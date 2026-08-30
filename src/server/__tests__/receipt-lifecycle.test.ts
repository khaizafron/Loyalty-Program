import { ReceiptService } from '../services/receiptService.js';
import { VoucherService } from '../services/voucherService.js';
import { AuthService } from '../services/authService.js';
import { db } from '../db/index.js';

export async function runReceiptLifecycleTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  let user: Awaited<ReturnType<typeof AuthService.register>>;
  let admin: Awaited<ReturnType<typeof AuthService.register>>;
  try {
    user = await AuthService.register({
      email: `receipt_user_${Date.now()}@example.com`,
      name: 'Receipt Tester',
      password: 'Password123!'
    });

    admin = await AuthService.register({
      email: `admin_tester_${Date.now()}@example.com`,
      name: 'Admin Tester',
      password: 'Password123!',
      role: 'ADMIN'
    });
  } catch (err: any) {
    const error = err?.message || 'Test setup failed.';
    return [
      { name: 'Lifecycle - Receipt Submission Initialized to PENDING', passed: false, error },
      { name: 'Lifecycle - Admin Approval Transitions to APPROVED & Issues 1 Voucher', passed: false, error },
      { name: 'Lifecycle - Receipt Rejection with Reason Issues NO Voucher', passed: false, error },
      { name: 'Lifecycle - Reject Invalid State Transitions (Approved/Rejected is Terminal)', passed: false, error },
      { name: 'Validation - Reject Missing Order ID Submission', passed: false, error },
      { name: 'Persistence - Startup Seeding Never Overwrites Live Receipt Status', passed: false, error }
    ];
  }

  // Test 1: Submit receipt starts in PENDING status
  let receiptId = '';
  try {
    const receipt = await ReceiptService.submitReceipt({
      userId: user.user.id,
      orderId: 'ORD-2026-TEST1',
      merchantName: 'Best Buy Electronics',
      amount: 250.00,
      currency: 'MYR',
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-1.svg',
      imageMimeType: 'image/svg+xml'
    });

    receiptId = receipt.id;
    if (receipt.status !== 'PENDING') {
      throw new Error(`Expected status PENDING, got ${receipt.status}`);
    }
    if (receipt.amount !== 250.00) {
      throw new Error(`Expected amount 250.00, got ${receipt.amount}`);
    }

    results.push({ name: 'Lifecycle - Receipt Submission Initialized to PENDING', passed: true });
  } catch (err: any) {
    results.push({ name: 'Lifecycle - Receipt Submission Initialized to PENDING', passed: false, error: err.message });
  }

  // Test 2: Admin Approval creates Exactly One Voucher
  try {
    const { receipt, voucher } = await ReceiptService.approveReceipt(receiptId, admin.user.id);
    if (receipt.status !== 'APPROVED') {
      throw new Error(`Expected status APPROVED, got ${receipt.status}`);
    }
    if (receipt.reviewed_by !== admin.user.id) {
      throw new Error('reviewed_by was not set to admin ID');
    }
    if (!voucher || !voucher.code.startsWith('LOYAL-')) {
      throw new Error('Valid voucher was not generated on approval');
    }
    if (voucher.user_id !== user.user.id) {
      throw new Error('Voucher user_id does not match receipt owner');
    }

    // Verify user can find voucher in wallet
    const userVouchers = await VoucherService.getUserVouchers(user.user.id);
    const foundVoucher = userVouchers.find(v => v.id === voucher.id);
    if (!foundVoucher) {
      throw new Error('Voucher not queryable in user wallet');
    }

    results.push({ name: 'Lifecycle - Admin Approval Transitions to APPROVED & Issues 1 Voucher', passed: true });
  } catch (err: any) {
    results.push({ name: 'Lifecycle - Admin Approval Transitions to APPROVED & Issues 1 Voucher', passed: false, error: err.message });
  }

  // Test 3: Receipt Rejection with Reason creates Zero Vouchers
  try {
    const rejectReceipt = await ReceiptService.submitReceipt({
      userId: user.user.id,
      orderId: 'ORD-2026-TEST2',
      merchantName: 'Unclear Coffee Store',
      amount: 12.50,
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-2.svg',
      imageMimeType: 'image/svg+xml'
    });

    const rejectionReason = 'Receipt is blurry and date does not match current promotional period';
    const rejectedResult = await ReceiptService.rejectReceipt(rejectReceipt.id, admin.user.id, rejectionReason);

    if (rejectedResult.status !== 'REJECTED') {
      throw new Error(`Expected status REJECTED, got ${rejectedResult.status}`);
    }
    if (rejectedResult.rejection_reason !== rejectionReason) {
      throw new Error('Rejection reason was not saved');
    }

    // Verify no voucher exists for this receipt
    const allVouchers = await db.findAllVouchers();
    const hasVoucher = allVouchers.some(v => v.receipt_id === rejectReceipt.id);
    if (hasVoucher) {
      throw new Error('A voucher was unexpectedly created for a rejected receipt');
    }

    results.push({ name: 'Lifecycle - Receipt Rejection with Reason Issues NO Voucher', passed: true });
  } catch (err: any) {
    results.push({ name: 'Lifecycle - Receipt Rejection with Reason Issues NO Voucher', passed: false, error: err.message });
  }

  // Test 4: Invalid State Transitions (e.g. Cannot approve already rejected receipt)
  try {
    const freshReceipt = await ReceiptService.submitReceipt({
      userId: user.user.id,
      orderId: 'ORD-2026-TEST3',
      merchantName: 'Test Market',
      amount: 30.00,
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-3.svg',
      imageMimeType: 'image/svg+xml'
    });

    await ReceiptService.rejectReceipt(freshReceipt.id, admin.user.id, 'Invalid store');

    let approvalRejected = false;
    try {
      await ReceiptService.approveReceipt(freshReceipt.id, admin.user.id);
    } catch {
      approvalRejected = true;
    }

    if (!approvalRejected) {
      throw new Error('System allowed approving an already rejected receipt');
    }

    results.push({ name: 'Lifecycle - Reject Invalid State Transitions (Approved/Rejected is Terminal)', passed: true });
  } catch (err: any) {
    results.push({ name: 'Lifecycle - Reject Invalid State Transitions (Approved/Rejected is Terminal)', passed: false, error: err.message });
  }

  // Test 5: Reject Missing Order ID Submission
  try {
    let missingOrderIdBlocked = false;
    try {
      await ReceiptService.submitReceipt({
        userId: user.user.id,
        orderId: '',
        merchantName: 'Test Store',
        amount: 50.00,
        purchaseDate: '2026-08-27',
        imageUrl: '/assets/sample-receipt-1.svg',
        imageMimeType: 'image/svg+xml'
      });
    } catch (err: any) {
      if (err.message.includes('Order ID is required')) {
        missingOrderIdBlocked = true;
      }
    }

    if (!missingOrderIdBlocked) {
      throw new Error('System allowed submission without mandatory Order ID');
    }

    results.push({ name: 'Validation - Reject Missing Order ID Submission', passed: true });
  } catch (err: any) {
    results.push({ name: 'Validation - Reject Missing Order ID Submission', passed: false, error: err.message });
  }

  // Test 6: Oversized receipt file rejected (PDF §8 / §9)
  try {
    // ~7.5M base64 chars decode to ~5.6 MB, above the 5 MB limit.
    const bigPayload = 'A'.repeat(Math.floor(7.5 * 1024 * 1024));
    let oversizedBlocked = false;
    try {
      await ReceiptService.submitReceipt({
        userId: user.user.id,
        orderId: 'ORD-2026-BIG',
        merchantName: 'Big File Store',
        amount: 10,
        purchaseDate: '2026-08-27',
        imageUrl: `data:image/png;base64,${bigPayload}`,
        imageMimeType: 'image/png'
      });
    } catch (err: any) {
      oversizedBlocked = err.code === 'FILE_TOO_LARGE';
    }

    if (!oversizedBlocked) {
      throw new Error('Oversized receipt file was not rejected with FILE_TOO_LARGE.');
    }

    results.push({ name: 'Validation - Oversized Receipt File Rejected', passed: true });
  } catch (err: any) {
    results.push({ name: 'Validation - Oversized Receipt File Rejected', passed: false, error: err.message });
  }

  // Test 7: Disallowed MIME type rejected (PDF §8 / §9)
  try {
    let invalidMimeBlocked = false;
    try {
      await ReceiptService.submitReceipt({
        userId: user.user.id,
        orderId: 'ORD-2026-EXE',
        merchantName: 'Shady Downloads',
        amount: 10,
        purchaseDate: '2026-08-27',
        imageUrl: 'data:application/x-msdownload;base64,TVqQAAMAAAA=',
        imageMimeType: 'application/x-msdownload'
      });
    } catch (err: any) {
      invalidMimeBlocked = err.code === 'INVALID_FILE_TYPE';
    }

    if (!invalidMimeBlocked) {
      throw new Error('Disallowed receipt MIME type was not rejected with INVALID_FILE_TYPE.');
    }

    results.push({ name: 'Validation - Disallowed Receipt MIME Type Rejected', passed: true });
  } catch (err: any) {
    results.push({ name: 'Validation - Disallowed Receipt MIME Type Rejected', passed: false, error: err.message });
  }

  // Test 8: Startup seeding must NEVER overwrite live receipt status (root-cause regression).
  // Simulates the application restart path: a fresh Database init() runs seedDefaultData(),
  // which must insert-or-ignore seed rows and never reset an existing receipt's status.
  try {
    const pool = await db.getPool();
    const sid = 'rec_sample_002';

    // Ensure the seed receipt rec_sample_002 exists for the test to run.
    const exists = await pool.query('SELECT 1 FROM receipts WHERE id = $1;', [sid]);
    if (!exists.rows[0]) {
      await pool.query(
        `INSERT INTO receipts (
           id, user_id, order_id, merchant_name, amount, currency,
           purchase_date, receipt_date, file_path, image_url, image_mime_type,
           status, submitted_at, created_at, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'PENDING', NOW(), NOW(), NOW());`,
        [
          sid,
          user.user.id,
          'ORD-SAMPLE-002',
          'Sample Merchant',
          100.00,
          'MYR',
          '2026-08-27',
          '2026-08-27',
          '/assets/sample-receipt-2.svg',
          '/assets/sample-receipt-2.svg',
          'image/svg+xml'
        ]
      );
    }

    // Capture the pre-restart persisted state.
    const before = await pool.query('SELECT status, updated_at FROM receipts WHERE id = $1;', [sid]);
    if (!before.rows[0]) {
      throw new Error('Seed receipt rec_sample_002 not found.');
    }

    // Simulate a live admin decision on the seed receipt, then confirm a restart
    // (fresh Database init -> seedDefaultData) does NOT overwrite it.
    await pool.query(
      `UPDATE receipts SET status = 'APPROVED', reviewed_by = $1, reviewed_at = NOW(), updated_at = NOW() WHERE id = $2;`,
      [admin.user.id, sid]
    );

    const { Database } = await import('../db/index.js');
    const reinit = new Database();
    await reinit.init(); // runs seedDefaultData() again — must be insert-only
    await reinit.close().catch(() => undefined);

    const after = await pool.query('SELECT status, reviewed_by FROM receipts WHERE id = $1;', [sid]);
    if (after.rows[0].status !== 'APPROVED' || after.rows[0].reviewed_by !== admin.user.id) {
      throw new Error(
        `Restart seeding overwrote live state: status=${after.rows[0].status} reviewed_by=${after.rows[0].reviewed_by}`
      );
    }

    // Restore the seed receipt's deterministic demo state for a clean baseline.
    await pool.query(
      `UPDATE receipts SET status = 'PENDING', rejection_reason = NULL, reviewed_by = NULL, reviewed_at = NULL, updated_at = NOW() WHERE id = $1;`,
      [sid]
    );

    results.push({ name: 'Persistence - Startup Seeding Never Overwrites Live Receipt Status', passed: true });
  } catch (err: any) {
    results.push({ name: 'Persistence - Startup Seeding Never Overwrites Live Receipt Status', passed: false, error: err.message });
  }

  return results;
}
