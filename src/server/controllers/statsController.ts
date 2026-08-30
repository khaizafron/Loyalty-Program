import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { db } from '../db/index.js';
import { toAppError } from '../utils/errors.js';

export class StatsController {
  public static async getStats(req: AuthenticatedRequest, res: Response) {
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

      // If user is ADMIN, return global system stats; if regular USER, return their personal stats
      const targetUserId = req.user.role === 'ADMIN' ? undefined : req.user.id;
      const stats = await db.getStats(targetUserId);

      return res.status(200).json({
        success: true,
        data: stats
      });
    } catch (err: any) {
      const error = toAppError(err, 'SERVER_ERROR', 500);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to calculate stats.'
        }
      });
    }
  }
}
