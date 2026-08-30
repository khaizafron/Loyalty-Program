import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { db } from './index.js';

/**
 * Standalone seed entry point (`npm run seed`).
 *
 * Connects to PostgreSQL using DATABASE_URL, applies any pending SQL
 * migrations, then upserts the deterministic seed data (default admin,
 * default members, sample receipt/voucher, audit entry). The seed is
 * idempotent: running it repeatedly never duplicates users, receipts,
 * vouchers, or audit rows, and documented credentials keep working.
 */
async function main(): Promise<void> {
  await db.init();
  console.log('[seed] Migrations applied and deterministic seed data upserted (idempotent).');
  await db.close();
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
      console.error('[seed] Fatal seed error:', error instanceof Error ? error.message : error);
      process.exit(1);
    });
}
