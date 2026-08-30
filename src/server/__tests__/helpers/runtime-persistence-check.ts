import { Database } from '../../../src/server/db/index.js';
import { ReceiptService } from '../../../src/server/services/receiptService.js';
import { VoucherService } from '../../../src/server/services/voucherService.js';

async function runVerification() {
  console.log('--- STARTING RUNTIME PERSISTENCE VERIFICATION ---');
  const db = new Database();
  await db.init();
  const pool = await db.getPool();

  const sid = 'rec_runtime_verify_001';
  const uid = 'usr_user_001'; // Seed user Khairulanuar
  const aid = 'usr_admin_001'; // Seed admin

  // Clean up any stale verify data
  await pool.query('DELETE FROM vouchers WHERE receipt_id = $1;', [sid]);
  await pool.query('DELETE FROM receipts WHERE id = $1;', [sid]);

  console.log('1. Uploading receipt (status PENDING)...');
  const receipt = await ReceiptService.submitReceipt({
    userId: uid,
    orderId: 'ORD-RUNTIME-VERIFY',
    merchantName: 'Runtime Test Store',
    amount: 150.00,
    currency: 'MYR',
    purchaseDate: '2026-08-30',
    imageUrl: '/assets/sample-receipt-1.svg',
    imageMimeType: 'image/svg+xml'
  });

  // Manually force ID to rec_runtime_verify_001 for trace
  await pool.query('UPDATE receipts SET id = $1 WHERE id = $2;', [sid, receipt.id]);
  
  // Verify PENDING
  const checkPending = await pool.query('SELECT status FROM receipts WHERE id = $1;', [sid]);
  console.log('   Receipt status:', checkPending.rows[0].status);
  if (checkPending.rows[0].status !== 'PENDING') {
    throw new Error('Expected receipt to be PENDING');
  }

  console.log('2. Approving receipt...');
  const approveRes = await ReceiptService.approveReceipt(sid, aid);
  console.log('   Receipt status:', approveRes.receipt.status);
  console.log('   Voucher generated:', approveRes.voucher.code);

  // Check database
  const checkApproved = await pool.query('SELECT status FROM receipts WHERE id = $1;', [sid]);
  if (checkApproved.rows[0].status !== 'APPROVED') {
    throw new Error('Expected status APPROVED');
  }
  const checkVoucher = await pool.query('SELECT id, code FROM vouchers WHERE receipt_id = $1;', [sid]);
  if (checkVoucher.rows.length !== 1) {
    throw new Error('Expected exactly one voucher to exist');
  }

  console.log('3. Closing database connection (simulating server shutdown)...');
  await db.close();

  console.log('4. Re-initializing database (simulating server startup & seedDefaultData execution)...');
  const dbRestart = new Database();
  await dbRestart.init();
  const poolRestart = await dbRestart.getPool();

  console.log('5. Refreshing status and checking persistence...');
  const afterRestart = await poolRestart.query('SELECT status, reviewed_by FROM receipts WHERE id = $1;', [sid]);
  console.log('   Receipt status after restart:', afterRestart.rows[0].status);
  if (afterRestart.rows[0].status !== 'APPROVED') {
    throw new Error('Overwrote live status on restart! Overwritten status: ' + afterRestart.rows[0].status);
  }

  const voucherAfterRestart = await poolRestart.query('SELECT code FROM vouchers WHERE receipt_id = $1;', [sid]);
  console.log('   Voucher code after restart:', voucherAfterRestart.rows[0].code);
  if (voucherAfterRestart.rows.length !== 1) {
    throw new Error('Voucher lost after restart!');
  }

  console.log('6. Cleaning up test data...');
  await poolRestart.query('DELETE FROM vouchers WHERE receipt_id = $1;', [sid]);
  await poolRestart.query('DELETE FROM receipts WHERE id = $1;', [sid]);

  await dbRestart.close();
  console.log('--- RUNTIME PERSISTENCE VERIFICATION SUCCESSFUL (PASS) ---');
}

runVerification().catch(err => {
  console.error('--- RUNTIME PERSISTENCE VERIFICATION FAILED ---');
  console.error(err);
  process.exit(1);
});

