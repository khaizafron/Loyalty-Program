import { ReceiptService } from '../services/receiptService.js';
import { AuthService } from '../services/authService.js';
import { db } from '../db/index.js';

export async function runDuplicateApprovalConcurrencyTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  let user: Awaited<ReturnType<typeof AuthService.register>>;
  let admin: Awaited<ReturnType<typeof AuthService.register>>;
  try {
    user = await AuthService.register({
      email: `concurrency_user_${Date.now()}@example.com`,
      name: 'Concurrent User',
      password: 'Password123!'
    });

    admin = await AuthService.register({
      email: `concurrency_admin_${Date.now()}@example.com`,
      name: 'Concurrent Admin',
      password: 'Password123!',
      role: 'ADMIN'
    });
  } catch (err: any) {
    const error = err?.message || 'Test setup failed.';
    return [
      {
        name: 'Duplicate Guard - 10 Concurrent Approval Requests yield EXACTLY 1 Voucher & 9 Conflicts',
        passed: false,
        error
      },
      {
        name: 'Duplicate Guard - Sequential Duplicate Approval Blocked with Idempotency Guard',
        passed: false,
        error
      }
    ];
  }

  // Test 1: High Concurrency Race Condition (10 parallel approval requests)
  try {
    const testReceipt = await ReceiptService.submitReceipt({
      userId: user.user.id,
      orderId: 'ORD-CONC-001',
      merchantName: 'Apple Store Downtown',
      amount: 1299.00,
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-1.svg',
      imageMimeType: 'image/svg+xml'
    });

    const parallelAttempts = 10;
    const approvalPromises = Array.from({ length: parallelAttempts }, () =>
      ReceiptService.approveReceipt(testReceipt.id, admin.user.id)
        .then(() => ({ success: true, error: null }))
        .catch((err: any) => ({ success: false, error: err.message }))
    );

    const outcomes = await Promise.all(approvalPromises);
    const successfulCount = outcomes.filter(o => o.success).length;
    const failedCount = outcomes.filter(o => !o.success).length;

    if (successfulCount !== 1) {
      throw new Error(`CRITICAL INVARIANT BREACH: Expected exactly 1 approval to succeed, but ${successfulCount} succeeded!`);
    }

    if (failedCount !== parallelAttempts - 1) {
      throw new Error(`Expected ${parallelAttempts - 1} concurrent requests to be safely rejected, but got ${failedCount}`);
    }

    // Verify DB voucher count for this receipt
    const allVouchers = await db.findAllVouchers();
    const matchingVouchers = allVouchers.filter(v => v.receipt_id === testReceipt.id);
    if (matchingVouchers.length !== 1) {
      throw new Error(`DATABASE INVARIANT BREACH: Expected exactly 1 voucher in DB, but found ${matchingVouchers.length}`);
    }

    results.push({
      name: 'Duplicate Guard - 10 Concurrent Approval Requests yield EXACTLY 1 Voucher & 9 Conflicts',
      passed: true
    });
  } catch (err: any) {
    results.push({
      name: 'Duplicate Guard - 10 Concurrent Approval Requests yield EXACTLY 1 Voucher & 9 Conflicts',
      passed: false,
      error: err.message
    });
  }

  // Test 2: Double-Click / Sequential Retry Duplicate Rejection
  try {
    const doubleClickReceipt = await ReceiptService.submitReceipt({
      userId: user.user.id,
      orderId: 'ORD-CONC-002',
      merchantName: 'Nordstrom Retail',
      amount: 85.00,
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-2.svg',
      imageMimeType: 'image/svg+xml'
    });

    // First click: succeeds
    await ReceiptService.approveReceipt(doubleClickReceipt.id, admin.user.id);

    // Second click (delayed/retry): must fail with duplicate error
    let secondAttemptFailed = false;
    let errorMessage = '';
    try {
      await ReceiptService.approveReceipt(doubleClickReceipt.id, admin.user.id);
    } catch (err: any) {
      secondAttemptFailed = true;
      errorMessage = err.message;
    }

    if (!secondAttemptFailed) {
      throw new Error('Sequential duplicate approval was not blocked');
    }

    if (!errorMessage.includes('DUPLICATE_APPROVAL_ERROR') && !errorMessage.includes('already been approved')) {
      throw new Error(`Unexpected error message on duplicate approval: ${errorMessage}`);
    }

    results.push({
      name: 'Duplicate Guard - Sequential Duplicate Approval Blocked with Idempotency Guard',
      passed: true
    });
  } catch (err: any) {
    results.push({
      name: 'Duplicate Guard - Sequential Duplicate Approval Blocked with Idempotency Guard',
      passed: false,
      error: err.message
    });
  }

  return results;
}
