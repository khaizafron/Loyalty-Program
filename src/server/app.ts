import express, { Express, Request, Response, NextFunction } from 'express';
import path from 'path';
import { apiRouter } from './routes/api.js';
import { authenticateToken } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp(): Express {
  const app = express();

  // Security Headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
  });

  // Body Parsing with large payload limit for base64 / receipt images
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ extended: true, limit: '15mb' }));

  // Global Auth Context Middleware (populates req.user if Bearer token present)
  app.use(authenticateToken);

  // Serve static assets (sample receipts, icons, logos)
  app.use('/assets', express.static(path.resolve(process.cwd(), 'assets')));
  app.use('/assets', express.static(path.resolve(process.cwd(), 'public/assets')));
  app.use(express.static(path.resolve(process.cwd(), 'public')));

  // REST API Routes
  app.use('/api', apiRouter);

  // Handle unmatched API routes with JSON 404
  app.all('/api/*', (req: Request, res: Response) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `API route ${req.method} ${req.originalUrl} not found`
      }
    });
  });

  // Centralized Error Handling Middleware
  app.use(errorHandler);

  return app;
}
