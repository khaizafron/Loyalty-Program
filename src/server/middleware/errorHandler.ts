import { Request, Response, NextFunction } from 'express';
import { AppError, toAppError } from '../utils/errors.js';

export function errorHandler(err: AppError, req: Request, res: Response, next: NextFunction) {
  const error = toAppError(err, 'SERVER_ERROR', 500);
  res.status(error.statusCode).json({
    success: false,
    error: {
      code: error.code,
      message: error.message
    }
  });
}
