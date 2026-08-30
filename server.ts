import 'dotenv/config';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createApp } from './src/server/app.js';
import { getNodeEnv, getPort } from './src/server/config/env.js';

const PORT = getPort();
const isProd = getNodeEnv() === 'production';

async function startServer() {
  const app = createApp();

  if (!isProd) {
    // In development mode, wire Vite middleware into Express
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        host: '0.0.0.0',
        port: PORT
      },
      appType: 'spa'
    });

    app.use(vite.middlewares);

    // SPA fallback for client-side navigation
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }

      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    // In production mode, serve built assets from dist/
    const express = (await import('express')).default;
    app.use(express.static(path.resolve(process.cwd(), 'dist')));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.resolve(process.cwd(), 'dist/index.html'));
    });
  }

  const server = http.createServer(app);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Loyalty Program] Server running on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
    console.log(`[Loyalty Program] Author: Khairulanuar Khaidir`);
  });

  const shutdown = () => {
    console.log('[Loyalty Program] Gracefully shutting down server...');
    server.close(() => {
      console.log('[Loyalty Program] Server stopped.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('[Loyalty Program] Fatal server boot error:', err);
  process.exit(1);
});
