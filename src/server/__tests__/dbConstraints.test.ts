import './helpers/testEnv.js';
import assert from 'node:assert/strict';
import { db } from '../db/index.js';
import { AuthService } from '../services/authService.js';
import { generateSalt, hashPassword } from '../utils/crypto.js';

/**
 * Database-level verification suite (Backend Checkpoint 1).
 *
 * Runs against the real PostgreSQL instance configured via DATABASE_URL —
 * no mocks, no in-memory substitutes. Verifies:
 *   1. Required tables, constraints and indexes exist in PostgreSQL.
 *   2. ONE RECEIPT -> ZERO OR ONE VOUCHER is enforced at database level
 *      (UNIQUE constraint on vouchers.receipt_id).
 *   3. Foreign keys and CHECK constraints reject invalid data.
 *   4. The seed is idempotent and documented credentials authenticate.
 *   5. Transactions roll back cleanly on failure (no partial writes).
 */

type TestResult = { name: string; passed: boolean; error?: string };

const TEST_USER_EMAIL = 'db-constraint-test@loyaltypro.com';

async function getTableNames(): Promise<string[]> {
  const pool = await db.getPool();
  const res = await pool.query<{ tablename: string }>(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public';`
  );
  return res.rows.map((row) => row.tablename);
}

async function getConstraintNames(): Promise<string[]> {
  const pool = await db.getPool();
  const res = await pool.query<{ conname: string }>(
    `SELECT conname FROM pg_constraint
     WHERE conrelid IN ('users'::regclass, 'receipts'::regclass, 'vouchers'::regclass);`
  );
  return res.rows.map((row) => row.conname);
}

async function getCheckConstraints(): Promise<string[]> {
  const pool = await db.getPool();
  const res = await pool.query<{ conrelid: string; conname: string }>(
    `SELECT conrelid::regclass::text AS conrelid, conname FROM pg_constraint WHERE contype = 'c';`
  );
  return res.rows.map((row) => `${row.conrelid}.${row.conname}`);
}

async function getIndexNames(): Promise<string[]> {
  const pool = await db.getPool();
  const res = await pool.query<{ indexname: string }>(
    `SELECT indexname FROM pg_indexes
     WHERE schemaname = 'public'
       AND tablename IN ('users', 'receipts', 'vouchers', 'schema_migrations');`
  );
  return res.rows.map((row) => row.indexname);
}

async function createTestUserAndReceipt(): Promise<{ userId: string; receiptId: string }> {
  const passwordSalt = generateSalt();
  const passwordHash = await hashPassword('ConstraintTest123!', passwordSalt);

  const user = await db.createUser({
    email: TEST_USER_EMAIL,
    name: 'Constraint Test User',
    phone: '+60199999999',
    role: 'USER',
    password_hash: passwordHash,
    password_salt: passwordSalt
  });

  const receipt = await db.createReceipt({
    user_id: user.id,
    order_id: 'CONSTRAINT-TEST-001',
    merchant_name: 'Constraint Merchant',
    amount: 120,
    purchase_date: '2026-08-27',
    image_url: '/uploads/constraint-test.png',
    image_mime_type: 'image/png'
  });

  return { userId: user.id, receiptId: receipt.id };
}

async function cleanupTestData(): Promise<void> {
  const pool = await db.getPool();
  // FKs cascade users -> receipts -> vouchers, so deleting the user removes the chain.
  await pool.query(`DELETE FROM users WHERE email = $1;`, [TEST_USER_EMAIL]);
}

async function expectPgErrorCode(label: string, expectedCode: string, fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error ? (error as { code?: string }).code : undefined;
    assert.equal(code, expectedCode, `${label}: expected PostgreSQL error ${expectedCode}, got ${code}`);
    return;
  }
  assert.fail(`${label}: expected PostgreSQL error ${expectedCode}, but the operation succeeded.`);
}

export async function runDbConstraintTests(): Promise<TestResult[]> {
  const results: TestResult[] = [];

  const run = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      results.push({ name, passed: true });
    } catch (err: any) {
      results.push({ name, passed: false, error: err?.message ?? String(err) });
    }
  };

  try {
    await db.init();
  } catch (err: any) {
    results.push({
      name: 'DB - PostgreSQL connection (prerequisite for constraint tests)',
      passed: false,
      error: `${err?.message ?? String(err)} — remaining DB tests skipped because PostgreSQL is unreachable at DATABASE_URL.`
    });
    return results;
  }

  await run('DB - Required tables exist in PostgreSQL', async () => {
    const tables = await getTableNames();
    for (const table of ['users', 'receipts', 'vouchers', 'schema_migrations']) {
      assert.ok(tables.includes(table), `Missing table: ${table}`);
    }
  });

  await run('DB - Primary keys, foreign keys and unique constraints exist', async () => {
    const constraints = await getConstraintNames();
    for (const name of [
      'users_pkey',
      'users_email_key',
      'users_role_check',
      'receipts_pkey',
      'receipts_user_id_fkey',
      'receipts_reviewed_by_fkey',
      'vouchers_pkey',
      'vouchers_code_key',
      'vouchers_receipt_id_key',
      'vouchers_user_id_fkey',
      'vouchers_receipt_id_fkey'
    ]) {
      assert.ok(constraints.includes(name), `Missing constraint: ${name}`);
    }
  });


  await run('DB - CHECK constraints exist per specification', async () => {
    const checks = await getCheckConstraints();
    for (const expected of [
      'users.users_role_check',
      'receipts.receipts_amount_check',
      'receipts.receipts_status_check',
      'vouchers.vouchers_discount_amount_check',
      'vouchers.vouchers_discount_type_check',
      'vouchers.vouchers_status_check'
    ]) {
      assert.ok(checks.includes(expected), `Missing CHECK constraint: ${expected}`);
    }
  });

  await run('DB - Required indexes exist', async () => {
    const indexes = await getIndexNames();
    for (const name of [
      'users_email_key',
      'idx_users_email',
      'idx_receipts_user_id',
      'idx_receipts_status',
      'idx_receipts_created_at',
      'idx_vouchers_user_id',
      'idx_vouchers_receipt_id',
      'idx_vouchers_code',
      'idx_vouchers_status',
      'vouchers_code_key',
      'vouchers_receipt_id_key'
    ]) {
      assert.ok(indexes.includes(name), `Missing index: ${name}`);
    }
  });

  await run('DB - UNIQUE(receipt_id) enforces one receipt -> zero or one voucher', async () => {
    const { userId, receiptId } = await createTestUserAndReceipt();

    try {
      const pool = await db.getPool();
      await pool.query(
        `INSERT INTO vouchers (id, user_id, receipt_id, code, title, description, discount_amount, discount_type, status, expires_at)
         VALUES ($1, $2, $3, $4, 'First', 'First voucher', 10, 'FIXED', 'ACTIVE', NOW() + INTERVAL '30 days');`,
        ['vch_constraint_001', userId, receiptId, 'CONSTRAINT-CODE-1']
      );

      // A second voucher for the same receipt must be rejected by the database.
      await expectPgErrorCode(
        'second voucher for same receipt',
        '23505',
        () =>
          pool.query(
            `INSERT INTO vouchers (id, user_id, receipt_id, code, title, description, discount_amount, discount_type, status, expires_at)
             VALUES ($1, $2, $3, $4, 'Second', 'Duplicate voucher', 10, 'FIXED', 'ACTIVE', NOW() + INTERVAL '30 days');`,
            ['vch_constraint_002', userId, receiptId, 'CONSTRAINT-CODE-2']
          )
      );
    } finally {
      await cleanupTestData();
    }
  });

  await run('DB - Foreign keys reject orphaned rows', async () => {
    const pool = await db.getPool();

    await expectPgErrorCode(
      'voucher referencing missing receipt',
      '23503',
      () =>
        pool.query(
          `INSERT INTO vouchers (id, user_id, receipt_id, code, title, description, discount_amount, discount_type, status, expires_at)
           VALUES ('vch_orphan_001', 'usr_missing_001', 'rec_missing_001', 'ORPHAN-CODE-1', 'Orphan', 'No receipt', 10, 'FIXED', 'ACTIVE', NOW() + INTERVAL '30 days');`
        )
    );

    await expectPgErrorCode(
      'receipt referencing missing user',
      '23503',
      () =>
        pool.query(
          `INSERT INTO receipts (id, user_id, order_id, merchant_name, amount, currency, purchase_date, file_path, image_url, image_mime_type, status)
           VALUES ('rec_orphan_001', 'usr_missing_001', 'ORPHAN-ORDER-1', 'Orphan Merchant', 10, 'MYR', '2026-08-27', '/uploads/orphan.png', '/uploads/orphan.png', 'image/png', 'PENDING');`
        )
    );
  });

  await run('DB - CHECK constraints reject invalid data', async () => {
    const { userId, receiptId } = await createTestUserAndReceipt();

    try {
      const pool = await db.getPool();

      await expectPgErrorCode(
        'negative receipt amount',
        '23514',
        () =>
          pool.query(
            `INSERT INTO receipts (id, user_id, order_id, merchant_name, amount, currency, purchase_date, file_path, image_url, image_mime_type, status)
             VALUES ('rec_neg_001', $1, 'NEG-AMOUNT-ORDER', 'Merchant', -5, 'MYR', '2026-08-27', '/uploads/neg.png', '/uploads/neg.png', 'image/png', 'PENDING');`,
            [userId]
          )
      );

      await expectPgErrorCode(
        'invalid receipt status',
        '23514',
        () =>
          pool.query(
            `INSERT INTO receipts (id, user_id, order_id, merchant_name, amount, currency, purchase_date, file_path, image_url, image_mime_type, status)
             VALUES ('rec_badstatus_001', $1, 'BAD-STATUS-ORDER', 'Merchant', 10, 'MYR', '2026-08-27', '/uploads/bad.png', '/uploads/bad.png', 'image/png', 'INVALID_STATUS');`,
            [userId]
          )
      );

      await expectPgErrorCode(
        'invalid voucher discount type',
        '23514',
        () =>
          pool.query(
            `INSERT INTO vouchers (id, user_id, receipt_id, code, title, description, discount_amount, discount_type, status, expires_at)
             VALUES ('vch_badtype_001', $1, $2, 'BAD-TYPE-CODE', 'Bad', 'Bad type', 10, 'BOGUS', 'ACTIVE', NOW() + INTERVAL '30 days');`,
            [userId, receiptId]
          )
      );

      await expectPgErrorCode(
        'invalid voucher status',
        '23514',
        () =>
          pool.query(
            `INSERT INTO vouchers (id, user_id, receipt_id, code, title, description, discount_amount, discount_type, status, expires_at)
             VALUES ('vch_badstatus_001', $1, $2, 'BAD-STATUS-CODE', 'Bad', 'Bad status', 10, 'FIXED', 'UNUSED', NOW() + INTERVAL '30 days');`,
            [userId, receiptId]
          )
      );
    } finally {
      await cleanupTestData();
    }
  });

  await run('DB - Seed is idempotent and documented credentials authenticate', async () => {
    const pool = await db.getPool();
    const before = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users;');
    const receiptsBefore = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM receipts;');
    const vouchersBefore = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM vouchers;');

    // Close and re-initialise: genuinely re-runs migrations + seed against the
    // same PostgreSQL database. Nothing may be duplicated.
    await db.close();
    await db.init();

    const pool2 = await db.getPool();
    const after = await pool2.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM users;');
    const receiptsAfter = await pool2.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM receipts;');
    const vouchersAfter = await pool2.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM vouchers;');

    assert.equal(after.rows[0].count, before.rows[0].count, 'Seed must not duplicate users on re-run.');
    assert.equal(receiptsAfter.rows[0].count, receiptsBefore.rows[0].count, 'Seed must not duplicate receipts on re-run.');
    assert.equal(vouchersAfter.rows[0].count, vouchersBefore.rows[0].count, 'Seed must not duplicate vouchers on re-run.');

    // Documented assessment credentials must actually authenticate (real login path).
    const adminLogin = await AuthService.login({ email: 'admin@loyaltypro.com', password: 'AdminPassword123!' });
    assert.equal(adminLogin.user.role, 'ADMIN', 'Seeded admin must have ADMIN role.');
    assert.ok(adminLogin.token, 'Admin login must return a JWT.');

    const memberLogin = await AuthService.login({ email: 'khairul@loyaltypro.com', password: 'UserPassword123!' });
    assert.equal(memberLogin.user.role, 'USER', 'Seeded member must have USER role.');
    assert.ok(memberLogin.token, 'Member login must return a JWT.');
  });

  await run('DB - Failed transaction rolls back with no partial writes', async () => {
    const pool = await db.getPool();
    const client = await pool.connect();
    const { userId } = await createTestUserAndReceipt();

    try {
      await client.query('BEGIN;');
      await client.query(
        `INSERT INTO receipts (id, user_id, order_id, merchant_name, amount, currency, purchase_date, file_path, image_url, image_mime_type, status)
         VALUES ('rec_tx_001', $1, 'TX-ROLLBACK-ORDER', 'TX Merchant', 50, 'MYR', '2026-08-27', '/uploads/tx.png', '/uploads/tx.png', 'image/png', 'PENDING');`,
        [userId]
      );

      // Force a unique-violation failure inside the transaction (duplicate receipt id).
      let failed = false;
      try {
        await client.query(
          `INSERT INTO receipts (id, user_id, order_id, merchant_name, amount, currency, purchase_date, file_path, image_url, image_mime_type, status)
           VALUES ('rec_tx_001', $1, 'TX-ROLLBACK-ORDER-2', 'TX Merchant', 50, 'MYR', '2026-08-27', '/uploads/tx.png', '/uploads/tx.png', 'image/png', 'PENDING');`,
          [userId]
        );
      } catch (error) {
        failed = (error as { code?: string }).code === '23505';
      }
      assert.ok(failed, 'Duplicate primary key inside transaction must raise 23505.');

      await client.query('ROLLBACK;');

      const res = await pool.query(`SELECT COUNT(*)::text AS count FROM receipts WHERE order_id = 'TX-ROLLBACK-ORDER';`);
      assert.equal(res.rows[0].count, '0', 'Rolled-back transaction must leave no rows behind.');
    } finally {
      client.release();
      await cleanupTestData();
    }
  });

  await db.close();
  return results;
}

