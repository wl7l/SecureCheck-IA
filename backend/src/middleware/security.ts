import type { Request, Response, NextFunction } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { corsOrigins, env } from '../config/env.js';
import { AppError } from '../lib/errors.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Proteção CSRF (defesa em profundidade, além do cookie SameSite=Lax):
 * toda requisição que altera dados precisa do cabeçalho X-Requested-With (que um formulário
 * de outro site não consegue enviar) e, se o navegador mandar Origin, ela deve estar na lista.
 */
export function csrfGuard(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) return next();
  if (req.get('x-requested-with') !== 'SecureCheck') {
    return next(new AppError(403, 'Requisição bloqueada por segurança.', 'CSRF'));
  }
  const origin = req.get('origin');
  if (origin && !corsOrigins.includes(origin)) {
    return next(new AppError(403, 'Origem não autorizada.', 'ORIGEM'));
  }
  next();
}

const message = (m: string) => ({ error: { code: 'LIMITE', message: m } });

/** Limite geral por IP. */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: message('Muitas requisições. Aguarde alguns minutos.'),
});

/**
 * Chamadas que consomem IA ou fazem verificações de rede: limite por VISITANTE e, como o
 * visitante é anônimo (basta apagar o cookie para virar outro), também por IP.
 */
const aiPerVisitor = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.AI_HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? `u:${req.user.id}` : `ip:${ipKeyGenerator(req.ip ?? '')}`),
  message: message('Você atingiu o limite de análises por hora. Tente novamente mais tarde.'),
});
const aiPerIp = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.AI_HOURLY_LIMIT_PER_IP,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: (req) => `aiip:${ipKeyGenerator(req.ip ?? '')}`,
  message: message('Muitas análises a partir desta rede. Tente novamente mais tarde.'),
});
export function aiLimiter(req: Request, res: Response, next: NextFunction) {
  aiPerIp(req, res, (err?: unknown) => (err ? next(err) : aiPerVisitor(req, res, next)));
}
