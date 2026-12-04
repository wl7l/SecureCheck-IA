import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { corsOrigins, env } from './config/env.js';
import { errorHandler, notFound } from './lib/errors.js';
import { csrfGuard, globalLimiter } from './middleware/security.js';
import userRoutes from './modules/users/routes.js';
import analysisRoutes from './modules/analysis/routes.js';
import linkRoutes from './modules/links/routes.js';
import assistantRoutes from './modules/assistant/routes.js';
import libraryRoutes from './modules/library/routes.js';
import quizRoutes from './modules/quiz/routes.js';
import dashboardRoutes from './modules/dashboard/routes.js';
import threatRoutes from './modules/threats/routes.js';
import { getAi } from './modules/ai/index.js';
import { ocrEnabled } from './modules/analysis/extract.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);

  // A API só devolve JSON/PDF/CSV: política de conteúdo mais restritiva possível
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );
  app.use(cors({ origin: corsOrigins, credentials: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], allowedHeaders: ['Content-Type', 'X-Requested-With'] }));
  app.use(globalLimiter);
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());
  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(csrfGuard);

  app.get('/api/health', (_req, res) => res.json({ ok: true, ai: getAi()?.label ?? null, ocr: ocrEnabled(), linkNetworkChecks: env.LINK_NETWORK_CHECKS }));
  app.use('/api/me', userRoutes);
  app.use('/api/analyses', analysisRoutes);
  app.use('/api/links', linkRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/quiz', quizRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/threats', threatRoutes);

  app.use((_req, _res, next) => next(notFound('Rota não encontrada.')));
  app.use(errorHandler);
  return app;
}
