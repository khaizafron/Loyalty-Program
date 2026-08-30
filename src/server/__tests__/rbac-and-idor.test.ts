import { ReceiptService } from '../services/receiptService.js';
import { VoucherService } from '../services/voucherService.js';
import { AuthService } from '../services/authService.js';

export async function runRbacAndIdorTests(): Promise<{ name: string; passed: boolean; error?: string }[]> {
  const results: { name: string; passed: boolean; error?: string }[] = [];

  let userA: Awaited<ReturnType<typeof AuthService.register>>;
  let userB: Awaited<ReturnType<typeof AuthService.register>>;
  let admin: Awaited<ReturnType<typeof AuthService.register>>;
  let receiptA: Awaited<ReturnType<typeof ReceiptService.submitReceipt>>;
  try {
    userA = await AuthService.register({
      email: `usera_${Date.now()}@example.com`,
      name: 'User Alice',
      password: 'Password123!'
    });

    userB = await AuthService.register({
      email: `userb_${Date.now()}@example.com`,
      name: 'User Bob',
      password: 'Password123!'
    });

    admin = await AuthService.register({
      email: `admin_idor_${Date.now()}@example.com`,
      name: 'Admin Carol',
      password: 'Password123!',
      role: 'ADMIN'
    });

    receiptA = await ReceiptService.submitReceipt({
      userId: userA.user.id,
      orderId: 'ORD-IDOR-001',
      merchantName: 'Alice Secret Store',
      amount: 199.99,
      purchaseDate: '2026-08-27',
      imageUrl: '/assets/sample-receipt-1.svg',
      imageMimeType: 'image/svg+xml'
    });
  } catch (err: any) {
    const error = err?.message || 'Test setup failed.';
    return [
      { name: 'Security - IDOR Protection on Receipts (Cross-User Access Blocked)', passed: false, error },
      { name: 'Security - RBAC Admin Legitimate Review Access Allowed', passed: false, error },
      { name: 'Security - IDOR Protection on Vouchers (Cross-User Access Blocked)', passed: false, error }
    ];
  }

  // Test 1: IDOR - User B cannot view User A's receipt
  try {
    let unauthorizedBlocked = false;
    try {
      await ReceiptService.getReceiptById(receiptA.id, userB.user.id, userB.user.role);
    } catch (err: any) {
      if (err.message.includes('AUTHORIZATION_ERROR')) {
        unauthorizedBlocked = true;
      }
    }

    if (!unauthorizedBlocked) {
      throw new Error('IDOR VULNERABILITY: User B was able to access User A receipt!');
    }

    results.push({ name: 'Security - IDOR Protection on Receipts (Cross-User Access Blocked)', passed: true });
  } catch (err: any) {
    results.push({ name: 'Security - IDOR Protection on Receipts (Cross-User Access Blocked)', passed: false, error: err.message });
  }

  // Test 2: Admin CAN view User A's receipt for legitimate review
  try {
    const adminView = await ReceiptService.getReceiptById(receiptA.id, admin.user.id, admin.user.role);
    if (!adminView || adminView.id !== receiptA.id) {
      throw new Error('Admin was blocked from legitimate receipt review');
    }
    results.push({ name: 'Security - RBAC Admin Legitimate Review Access Allowed', passed: true });
  } catch (err: any) {
    results.push({ name: 'Security - RBAC Admin Legitimate Review Access Allowed', passed: false, error: err.message });
  }

  // Admin approves User A's receipt to generate voucher
  const { voucher } = await ReceiptService.approveReceipt(receiptA.id, admin.user.id);

  // Test 3: IDOR - User B cannot view User A's voucher
  try {
    let voucherBlocked = false;
    try {
      await VoucherService.getVoucherById(voucher.id, userB.user.id, userB.user.role);
    } catch (err: any) {
      if (err.message.includes('AUTHORIZATION_ERROR')) {
        voucherBlocked = true;
      }
    }

    if (!voucherBlocked) {
      throw new Error('IDOR VULNERABILITY: User B was able to view User A voucher!');
    }

    results.push({ name: 'Security - IDOR Protection on Vouchers (Cross-User Access Blocked)', passed: true });
  } catch (err: any) {
    results.push({ name: 'Security - IDOR Protection on Vouchers (Cross-User Access Blocked)', passed: false, error: err.message });
  }



  return results;
}
