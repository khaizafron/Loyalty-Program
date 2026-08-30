import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { ReceiptService } from '../services/receiptService.js';
import { VoucherService } from '../services/voucherService.js';
import { db } from '../db/index.js';
import { ReceiptStatus } from '../../shared/types.js';
import { toAppError } from '../utils/errors.js';

export class AdminController {
  public static async getReceiptsQueue(req: AuthenticatedRequest, res: Response) {
    try {
      const status = req.query.status as ReceiptStatus | undefined;
      const receipts = await ReceiptService.getAdminReceipts(status);
      return res.status(200).json({
        success: true,
        data: receipts
      });
    } catch (err: any) {
      const error = toAppError(err, 'SERVER_ERROR', 500);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to retrieve receipt queue.'
        }
      });
    }
  }

  public static async getReceiptById(req: AuthenticatedRequest, res: Response) {
    try {
      const id = req.params.receiptId || req.params.id;
      const receipt = await ReceiptService.getReceiptById(id, req.user!.id, 'ADMIN');
      return res.status(200).json({
        success: true,
        data: receipt
      });
    } catch (err: any) {
      const error = toAppError(err, 'INVALID_REQUEST', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to retrieve receipt.'
        }
      });
    }
  }

  // CRITICAL INVARIANT: 1 RECEIPT -> EXACTLY 1 APPROVAL -> EXACTLY 1 VOUCHER
  public static async approveReceipt(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user || req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Administrative privileges required.'
          }
        });
      }

      const id = req.params.receiptId || req.params.id;
      const { discount_amount, title, description } = req.body || {};

      const result = await ReceiptService.approveReceipt(id, req.user.id, {
        discount_amount: discount_amount ? Number(discount_amount) : undefined,
        title,
        description
      });

      return res.status(200).json({
        success: true,
        data: result,
        message: `Receipt successfully approved. Voucher ${result.voucher.code} issued.`
      });
    } catch (err: any) {
      const error = toAppError(err, 'APPROVAL_FAILED', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to approve receipt.'
        }
      });
    }
  }

  public static async rejectReceipt(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user || req.user.role !== 'ADMIN') {
        return res.status(403).json({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'Administrative privileges required.'
          }
        });
      }

      const id = req.params.receiptId || req.params.id;
      const { reason } = req.body || {};

      if (!reason || reason.trim().length === 0) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'MISSING_REJECTION_REASON',
            message: 'A non-empty rejection reason must be specified.'
          }
        });
      }

      const result = await ReceiptService.rejectReceipt(id, req.user.id, reason);

      return res.status(200).json({
        success: true,
        data: result,
        message: 'Receipt rejected. No voucher was created.'
      });
    } catch (err: any) {
      const error = toAppError(err, 'REJECTION_FAILED', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to reject receipt.'
        }
      });
    }
  }

  public static async getAllVouchers(req: AuthenticatedRequest, res: Response) {
    try {
      const vouchers = await VoucherService.getAllVouchers();
      return res.status(200).json({
        success: true,
        data: vouchers
      });
    } catch (err: any) {
      const error = toAppError(err, 'SERVER_ERROR', 500);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to retrieve vouchers.'
        }
      });
    }
  }

}
