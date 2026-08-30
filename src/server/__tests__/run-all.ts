import './helpers/testEnv.js';
import { db } from '../db/index.js';
import { runAuthTests } from './auth.test.js';
import { runReceiptLifecycleTests } from './receipt-lifecycle.test.js';
import { runDuplicateApprovalConcurrencyTests } from './duplicate-approval-concurrency.test.js';
import { runRbacAndIdorTests } from './rbac-and-idor.test.js';
import { runDbConstraintTests } from './dbConstraints.test.js';

/**
 * Removes residue from previous test runs so the suite is rerunnable.
 *
 * Only non-seed accounts are purged (emails ending in @example.com plus the
 * db-constraint test account). Seed users (@loyaltypro.com) are untouched.
 * Dependent rows disappear automatically via FK behaviour:
 * receipts/vouchers ON DELETE CASCADE.
 */
async function purgeStaleTestData(): Promise<void> {
  const pool = await db.getPool();
  await pool.query(
    `DELETE FROM users
     WHERE email LIKE '%@example.com'
        OR email = 'db-constraint-test@loyaltypro.com';`
  );
}

async function main() {
  console.log('============================================================');
  console.log('LOYALTY PROGRAM APPLICATION — AUTOMATED TEST SUITE');
  console.log('Author: Khairulanuar Khaidir');
  console.log('============================================================\n');

  await purgeStaleTestData();

  console.log('[1/5] Running Auth Tests...');
  const authResults = await runAuthTests();
  logResults(authResults);

  console.log('\n[2/5] Running Receipt Lifecycle Tests...');
  const lifecycleResults = await runReceiptLifecycleTests();
  logResults(lifecycleResults);

  console.log('\n[3/5] Running Concurrency & Invariant Tests...');
  const concurrencyResults = await runDuplicateApprovalConcurrencyTests();
  logResults(concurrencyResults);

  console.log('\n[4/5] Running RBAC & IDOR Security Tests...');
  const securityResults = await runRbacAndIdorTests();
  logResults(securityResults);

  console.log('\n[5/5] Running Database Constraint & Invariant Tests...');
  const dbResults = await runDbConstraintTests();
  logResults(dbResults);
  const allResults = [
    ...authResults,
    ...lifecycleResults,
    ...concurrencyResults,
    ...securityResults,
    ...dbResults
  ];

  let passed = allResults.filter(r => r.passed).length;
  let failed = allResults.filter(r => !r.passed).length;

  console.log('\n============================================================');
  console.log(`TOTAL TESTS: ${allResults.length} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('============================================================');

  if (failed > 0) {
    process.exitCode = 1;
  } else {
    process.exitCode = 0;
  }
}

function logResults(results: { name: string; passed: boolean; error?: string }[]) {
  for (const res of results) {
    if (res.passed) {
      console.log(`  ✓ PASS: ${res.name}`);
    } else {
      console.error(`  ✗ FAIL: ${res.name}`);
      console.error(`    Error: ${res.error}`);
    }
  }
}

main().catch(err => {
  console.error('Fatal test suite error:', err);
  process.exit(1);
});
