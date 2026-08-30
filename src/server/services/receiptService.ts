import { db } from '../db/index.js';
import { generateVoucherCode } from '../utils/crypto.js';
import { getMaxFileSizeBytes } from '../config/env.js';
import { Receipt, ReceiptStatus, Voucher, UserRole } from '../../shared/types.js';
import { AppError } from '../utils/errors.js';

// Assessment PDF §8: "Consider reasonable file type and file size validation."
// Allowlist of MIME types accepted for receipt uploads.
const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf'
]);

/**
 * Parses a RFC 2397 data URL (`data:<mime>;base64,<payload>`) and estimates
 * the decoded binary size in bytes. Returns null when the URL is malformed.
 */
function parseDataUrl(dataUrl: string): { mime: string; bytes: number } | null {
  const match = /^data:([^;,]+)(;base64)?,([\s\S]*)$/.exec(dataUrl);
  if (!match) {
    return null;
  }

  const mime = match[1].toLowerCase();
  let bytes: number;

  if (match[2]) {
    const payload = match[3];
    const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0;
    bytes = Math.max(0, Math.floor((payload.length * 3) / 4) - padding);
  } else {
    bytes = Buffer.byteLength(match[3], 'utf8');
  }

  return { mime, bytes };
}

export class ReceiptService {
  public static async submitReceipt(data: {
    userId: string;
    orderId?: string;
    merchantName?: string;
    amount: number;
    currency?: string;
    purchaseDate: string;
    filePath?: string;
    imageUrl: string;
    imageMimeType: string;
  }): Promise<Receipt> {
    const parsedAmount = Number(data.amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      throw new AppError('INVALID_INPUT', 'Receipt amount must be a positive number greater than 0.', 400);
    }

    if (!data.purchaseDate) {
      throw new AppError('INVALID_INPUT', 'Purchase date is required.', 400);
    }

    if (!data.imageUrl) {
      throw new AppError('INVALID_INPUT', 'Receipt file or image is required.', 400);
    }

    if (!data.orderId || data.orderId.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'Order ID is required and cannot be empty.', 400);
    }

    // --- File validation: MIME type + size (PDF §8 / §9) ---
    let effectiveMime = (data.imageMimeType || '').trim().toLowerCase() || null;

    if (data.imageUrl.startsWith('data:')) {
      const parsed = parseDataUrl(data.imageUrl);
      if (!parsed) {
        throw new AppError('INVALID_INPUT', 'Receipt file is malformed: could not parse the uploaded data URL.', 400);
      }

      // The embedded data URL MIME type is authoritative; a mismatched
      // client-declared MIME type is treated as an invalid file submission.
      if (effectiveMime && effectiveMime !== parsed.mime) {
        throw new AppError('INVALID_FILE_TYPE', 'Declared receipt MIME type does not match the uploaded file content.', 400);
      }
      effectiveMime = parsed.mime;

      const maxSizeBytes = getMaxFileSizeBytes();
      if (parsed.bytes > maxSizeBytes) {
        throw new AppError(
          'FILE_TOO_LARGE',
          `Receipt file is too large (${(parsed.bytes / 1048576).toFixed(2)} MB). Maximum allowed size is ${(maxSizeBytes / 1048576).toFixed(0)} MB.`,
          400
        );
      }
    }

    if (!effectiveMime || !ALLOWED_RECEIPT_MIME_TYPES.has(effectiveMime)) {
      throw new AppError(
        'INVALID_FILE_TYPE',
        `Receipt file type "${effectiveMime || 'unknown'}" is not allowed. Supported types: JPEG, PNG, WEBP, GIF, SVG or PDF.`,
        400
      );
    }

    const orderId = data.orderId.trim();
    const merchantName = data.merchantName?.trim() || 'Store Receipt';

    // --- Business Rule: Prevent duplicate Order ID per user ---
    // Check if this user has already submitted a receipt with this Order ID
    const existingReceipt = await db.findReceiptByUserAndOrderId(data.userId, orderId);
    if (existingReceipt) {
      throw new AppError(
        'DUPLICATE_ORDER_ID',
        `You have already submitted a receipt for Order ID "${orderId}" (Status: ${existingReceipt.status}). Each order can only be submitted once.`,
        409 // Conflict
      );
    }

    return await db.createReceipt({
      user_id: data.userId,
      order_id: orderId,
      merchant_name: merchantName,
      amount: parsedAmount,
      currency: data.currency || 'MYR',
      purchase_date: data.purchaseDate,
      file_path: data.filePath || data.imageUrl,
      image_url: data.imageUrl,
      image_mime_type: effectiveMime
    });
  }

  public static async getUserReceipts(userId: string): Promise<Receipt[]> {
    return await db.findReceiptsByUserId(userId);
  }

  public static async getReceiptById(receiptId: string, requestingUserId: string, requestingUserRole: UserRole): Promise<Receipt> {
    const receipt = await db.findReceiptById(receiptId);
    if (!receipt) {
      throw new AppError('NOT_FOUND', 'Receipt not found.', 404);
    }

    // Strict IDOR Protection: Normal users can only access their own receipts
    if (requestingUserRole !== 'ADMIN' && receipt.user_id !== requestingUserId) {
      throw new AppError('FORBIDDEN', 'AUTHORIZATION_ERROR: You do not have permission to view this receipt.', 403);
    }

    return receipt;
  }

  public static async getAdminReceipts(statusFilter?: ReceiptStatus): Promise<Receipt[]> {
    return await db.findAllReceipts(statusFilter);
  }

  // --- CRITICAL: Transactional Approval with Invariant Enforcement ---
  // Invariant: 1 RECEIPT -> EXACTLY 1 APPROVAL -> EXACTLY 1 VOUCHER
  public static async approveReceipt(
    receiptId: string,
    adminId: string,
    customVoucher?: {
      discount_amount?: number;
      title?: string;
      description?: string;
    }
  ): Promise<{ receipt: Receipt; voucher: Voucher }> {
    const receipt = await db.findReceiptById(receiptId);
    if (!receipt) {
      throw new AppError('NOT_FOUND', 'Receipt not found.', 404);
    }

    // Calculate 10% reward in RM (minimum RM5.00)
    const discountAmount = customVoucher?.discount_amount && customVoucher.discount_amount > 0
      ? customVoucher.discount_amount
      : Math.max(5.00, Number((receipt.amount * 0.10).toFixed(2)));

    const voucherCode = generateVoucherCode('LOYAL');
    const title = customVoucher?.title || `RM${discountAmount.toFixed(2)} Reward Voucher`;
    // Merchant-focused description (order ID remains available via the
    // receipt join on voucher.order_id for full detail views).
    const merchantLabel = receipt.merchant_name?.trim() || 'your purchase';
    const description = customVoucher?.description || `Loyalty Reward for ${merchantLabel} (RM${receipt.amount.toFixed(2)})`;

    return await db.approveReceiptTransaction(receiptId, adminId, {
      code: voucherCode,
      title,
      description,
      discount_amount: discountAmount,
      discount_type: 'FIXED',
      expiresInDays: 45
    });
  }

  // --- Rejection with Mandatory Reason ---
  public static async rejectReceipt(
    receiptId: string,
    adminId: string,
    rejectionReason: string
  ): Promise<Receipt> {
    if (!rejectionReason || rejectionReason.trim().length === 0) {
      throw new AppError('INVALID_INPUT', 'A valid rejection reason must be provided when rejecting a receipt.', 400);
    }

    return await db.rejectReceiptTransaction(receiptId, adminId, rejectionReason.trim());
  }
}
