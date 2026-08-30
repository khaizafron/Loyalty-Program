import { db } from '../db/index.js';
import { Voucher, UserRole } from '../../shared/types.js';
import { AppError } from '../utils/errors.js';

export class VoucherService {
  public static async getUserVouchers(userId: string): Promise<Voucher[]> {
    return await db.findVouchersByUserId(userId);
  }

  public static async getVoucherById(voucherId: string, requestingUserId: string, requestingUserRole: UserRole): Promise<Voucher> {
    const voucher = await db.findVoucherById(voucherId);
    if (!voucher) {
      throw new AppError('NOT_FOUND', 'Voucher not found.', 404);
    }

    // IDOR Protection: User can only access their own vouchers
    if (requestingUserRole !== 'ADMIN' && voucher.user_id !== requestingUserId) {
      throw new AppError('FORBIDDEN', 'AUTHORIZATION_ERROR: You do not have permission to view this voucher.', 403);
    }

    return voucher;
  }

  public static async getAllVouchers(): Promise<Voucher[]> {
    return await db.findAllVouchers();
  }
}
