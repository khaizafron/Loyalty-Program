import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { ReceiptService } from '../services/receiptService.js';
import { toAppError } from '../utils/errors.js';

export class ReceiptController {
  public static async submit(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication is required to submit receipts.'
          }
        });
      }

      const { order_id, merchant_name, amount, currency, purchase_date, receipt_date, file_path, image_url, image_mime_type } = req.body;

      const receipt = await ReceiptService.submitReceipt({
        userId: req.user.id,
        orderId: order_id,
        merchantName: merchant_name,
        amount: Number(amount),
        currency: currency || 'MYR',
        purchaseDate: purchase_date || receipt_date,
        filePath: file_path,
        imageUrl: image_url || file_path,
        imageMimeType: image_mime_type || 'image/jpeg'
      });

      return res.status(201).json({
        success: true,
        data: receipt,
        message: 'Receipt submitted successfully and is pending review.'
      });
    } catch (err: any) {
      const error = toAppError(err, 'INVALID_RECEIPT_DATA', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to submit receipt.'
        }
      });
    }
  }

  public static async getMyReceipts(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication is required.'
          }
        });
      }

      const receipts = await ReceiptService.getUserReceipts(req.user.id);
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
          message: error.message || 'Failed to fetch receipts.'
        }
      });
    }
  }

  public static async getById(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication is required.'
          }
        });
      }

      const id = req.params.receiptId || req.params.id;
      const receipt = await ReceiptService.getReceiptById(id, req.user.id, req.user.role);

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
}
