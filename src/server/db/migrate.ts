import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { getDatabaseUrl } from '../config/env.js';
import { createPool } from './pool.js';
import { AppError } from '../utils/errors.js';

/**
 * SQL migration runner for the Loyalty Program backend.
 *
 * - Migrations live in src/server/db/migrations as numbered .sql files and are
 *   applied in lexicographic (numeric) order.
 * - Applied migrations are tracked in the `schema_migrations` table, making the
 *   process reproducible: from an empty PostgreSQL database every migration is
 *   applied; on an existing database only missing migrations run.
 * - Each migration executes inside its own transaction (atomic apply or rollback).
 * - Migration SQL must be idempotent (IF NOT EXISTS) so re-running against a
 *   database that already has the schema (but no tracking row) remains safe.
 */

function resolveMigrationsDir(): string {
  try {
    if (typeof import.meta.url === 'string' && import.meta.url.length > 0) {
      const moduleDir = path.dirname(fileURLToPath(import.meta.url));
      const relativeToModule = path.join(moduleDir, 'migrations');
      if (fs.existsSync(relativeToModule)) {
        return relativeToModule;
      }
    }
  } catch {
    // import.meta is unavailable in bundled CJS output; fall through to the
    // repository-root based resolution below.
  }

  // Fallback for bundled builds executed from the repository root.
  return path.resolve(process.cwd(), 'src/server/db/migrations');
}

const MIGRATIONS_DIR = resolveMigrationsDir();

export async function ensureMigrationTracking(pool: pg.Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export function listMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    throw new AppError('MIGRATION_ERROR', `Migrations directory not found: ${MIGRATIONS_DIR}`, 500);
  }

  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
}

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(pool: pg.Pool): Promise<MigrationResult> {
  await ensureMigrationTracking(pool);

  const files = listMigrationFiles();
  const tracked = await pool.query<{ filename: string }>('SELECT filename FROM schema_migrations;');
  const alreadyApplied = new Set(tracked.rows.map((row) => row.filename));

  const result: MigrationResult = { applied: [], skipped: [] };

  for (const file of files) {
    if (alreadyApplied.has(file)) {
      result.skipped.push(file);
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
    const client = await pool.connect();

    try {
      await client.query('BEGIN;');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1);', [file]);
      await client.query('COMMIT;');
      result.applied.push(file);
    } catch (error) {
      await client.query('ROLLBACK;').catch(() => undefined);
      const message = error instanceof Error ? error.message : String(error);
      throw new AppError('MIGRATION_ERROR', `Migration ${file} failed: ${message}`, 500);
    } finally {
      client.release();
    }
  }

  return result;
}

async function main(): Promise<void> {
  const connectionString = getDatabaseUrl();
  const pool = createPool(connectionString);

  try {
    await pool.query('SELECT 1;');
    const result = await runMigrations(pool);
    console.log('[migrate] PostgreSQL connection OK.');
    console.log(`[migrate] Applied: ${result.applied.length ? result.applied.join(', ') : '(none — database up to date)'}`);
    console.log(`[migrate] Already applied: ${result.skipped.length ? result.skipped.join(', ') : '(none)'}`);
  } finally {
    await pool.end();
  }
}

const invokedDirectly = (() => {
  try {
    return !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error('[migrate] Fatal migration error:', error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
