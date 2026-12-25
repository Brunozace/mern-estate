import { publicHtml } from './publicHtml.js';
import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { proxyHops } from './config.js';
import userRouter from './routes/user.route.js';
import authRouter from './routes/auth.route.js';
import listingRouter from './routes/listing.route.js';
import { createAdminRouter } from './routes/admin.route.js';
import { createAnalyticsRouter } from './routes/analytics.route.js';

export const clientDistPath = fileURLToPath(new URL('../client/dist/', import.meta.url));

async function databaseIsHealthy() {
  if (mongoose.connection.readyState !== 1) return false;
  await mongoose.connection.db.admin().command({ ping: 1 }, { timeoutMS: 2000 });
  return true;
}

// Importing the app never loads credentials, opens a database, or starts a server.
export function createApp({
  serveClient = process.env.NODE_ENV === 'production',
  trustProxy = proxyHops(),
  checkDatabase = databaseIsHealthy,
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.locals.shuttingDown = false;
  app.get('/api/health', async (req, res) => {
    res.set('Cache-Control', 'no-store');
    try {
      if (app.locals.shuttingDown || !(await checkDatabase())) throw new Error('Not ready');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'unavailable' });
    }
  });
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/admin', createAdminRouter());
  app.use('/api/analytics', createAnalyticsRouter());
  app.use('/api/user', userRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/listing', listingRouter);
  app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Ruta no encontrada' }));

  if (serveClient) {
    app.use('/assets', compression());
    // Only Vite's content-hashed assets are cached long-term. Never cache the SPA
    // entry point indefinitely, or returning visitors can keep an obsolete build.
    app.use('/assets', express.static(path.join(clientDistPath, 'assets'), { maxAge: '1y', immutable: true }));
    app.use('/assets', (req, res) => res.status(404).send('Asset not found'));
    app.use('/admin', (req, res, next) => { res.set('X-Robots-Tag', 'noindex, follow'); next(); });
    app.get('/index.html', (req,res)=>res.redirect(301,'/'));
    app.use(express.static(clientDistPath, {
      index: false,
      maxAge: '1h',
      setHeaders: (res, file) => { if (file.endsWith('.html')) res.set('Cache-Control', 'no-cache'); },
    }));
    publicHtml(app, path.join(clientDistPath, 'index.html'));
  }

  app.use((err, req, res, next) => {
    const statusCode = err.statusCode || err.status || 500;
    const privateApi = req.originalUrl.startsWith('/api/admin') || req.originalUrl.startsWith('/api/analytics');
    const message = (privateApi || process.env.NODE_ENV === 'production') && statusCode >= 500
      ? 'No se pudo completar la solicitud. Intenta nuevamente.'
      : err.message || 'Internal Server Error';
    res.status(statusCode).json({ success: false, statusCode, message });
  });
  return app;
}
