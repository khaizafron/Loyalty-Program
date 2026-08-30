import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { VoucherService } from '../services/voucherService.js';
import { toAppError } from '../utils/errors.js';

export class VoucherController {
  public static async getMyVouchers(req: AuthenticatedRequest, res: Response) {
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

      const vouchers = await VoucherService.getUserVouchers(req.user.id);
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
          message: error.message || 'Failed to fetch vouchers.'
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

      const { id } = req.params;
      const voucher = await VoucherService.getVoucherById(id, req.user.id, req.user.role);

      return res.status(200).json({
        success: true,
        data: voucher
      });
    } catch (err: any) {
      const error = toAppError(err, 'INVALID_REQUEST', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to retrieve voucher.'
        }
      });
    }
  }

}
