import pg from 'pg';

/**
 * Builds the production pg.Pool for the application.
 *
 * Rules enforced here (see .DOCS/02-ARCHITECTURE.md and checkpoint requirements):
 * - Configuration comes exclusively from the DATABASE_URL environment variable.
 * - No hardcoded credentials, no default connection string, no silent fallback
 *   to another database engine.
 * - SSL is enabled only when the connection string requests it via sslmode
 *   (require / verify-ca / verify-full), so local PostgreSQL instances work
 *   without TLS while managed instances keep encrypted transport.
 */
export function createPool(connectionString: string): pg.Pool {
  const sslModeMatch = /sslmode=([a-z-]+)/i.exec(connectionString);
  const sslMode = sslModeMatch ? sslModeMatch[1].toLowerCase() : undefined;

  let ssl: pg.PoolConfig['ssl'] = undefined;
  if (sslMode === 'require' || sslMode === 'verify-ca') {
    ssl = { rejectUnauthorized: false };
  } else if (sslMode === 'verify-full') {
    ssl = { rejectUnauthorized: true };
  }

  return new pg.Pool({
    connectionString,
    ssl,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  });
}
