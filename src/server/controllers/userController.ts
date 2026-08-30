import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { AuthService } from '../services/authService.js';
import { db } from '../db/index.js';
import { toAppError } from '../utils/errors.js';

export class UserController {
  public static async getProfile(req: AuthenticatedRequest, res: Response) {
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

      const user = await AuthService.getCurrentUser(req.user.id);
      if (!user) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User profile not found.'
          }
        });
      }

      return res.status(200).json({
        success: true,
        data: user
      });
    } catch (err: any) {
      const error = toAppError(err, 'SERVER_ERROR', 500);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to fetch user profile.'
        }
      });
    }
  }

  public static async updateProfile(req: AuthenticatedRequest, res: Response) {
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

      const { name, phone, email } = req.body;
      const updatedUser = await db.updateUser(req.user.id, {
        name: name !== undefined ? String(name).trim() : undefined,
        phone: phone !== undefined ? String(phone).trim() : undefined,
        email: email !== undefined ? String(email).trim() : undefined
      });

      return res.status(200).json({
        success: true,
        data: updatedUser,
        message: 'Profile updated successfully.'
      });
    } catch (err: any) {
      const error = toAppError(err, 'UPDATE_FAILED', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Failed to update profile.'
        }
      });
    }
  }
}
