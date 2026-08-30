import { Response } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { AuthService } from '../services/authService.js';
import { toAppError } from '../utils/errors.js';

export class AuthController {
  public static async register(req: AuthenticatedRequest, res: Response) {
    try {
      const { email, password, name, phone } = req.body;
      const result = await AuthService.register({ email, password, name, phone });
      return res.status(201).json({
        success: true,
        data: result,
        message: 'Account registered successfully.'
      });
    } catch (err: any) {
      const error = toAppError(err, 'REGISTRATION_ERROR', 400);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Registration failed.'
        }
      });
    }
  }

  public static async login(req: AuthenticatedRequest, res: Response) {
    try {
      const { email, password } = req.body;
      const result = await AuthService.login({ email, password });
      return res.status(200).json({
        success: true,
        data: result,
        message: 'Logged in successfully.'
      });
    } catch (err: any) {
      const error = toAppError(err, 'SERVER_ERROR', 500);
      return res.status(error.statusCode).json({
        success: false,
        error: {
          code: error.code,
          message: error.message || 'Authentication failed.'
        }
      });
    }
  }

  public static async logout(req: AuthenticatedRequest, res: Response) {
    return res.status(200).json({
      success: true,
      message: 'Logged out successfully.'
    });
  }

  public static async me(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: {
            code: 'UNAUTHORIZED',
            message: 'Authentication required.'
          }
        });
      }
      const user = await AuthService.getCurrentUser(req.user.id);
      if (!user) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'USER_NOT_FOUND',
            message: 'User not found.'
          }
        });
      }
      return res.status(200).json({
        success: true,
        data: user
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: {
          code: 'SERVER_ERROR',
          message: err.message || 'Failed to fetch user profile.'
        }
      });
    }
  }
}
