/**
 * Visitante anônimo — o SecureCheck não tem contas.
 *
 * Na primeira ação que precisa guardar algo (análise, quiz, progresso, preferências), o servidor
 * cria um identificador aleatório e o devolve num cookie httpOnly assinado. Esse identificador
 * agrupa o histórico daquele navegador. Não há nome, e-mail nem senha. Apagar os dados (ou os
 * cookies do navegador) desfaz o vínculo; visitantes inativos são apagados automaticamente.
 */
import type { Request, Response, NextFunction, CookieOptions } from 'express';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { env, isProd } from '../config/env.js';
import { query } from '../db/pool.js';

export const VISITOR_COOKIE = 'sc_visitor';
const COOKIE_DAYS = 365;

export interface Visitor {
  id: string;
  preferences: Record<string, unknown>;
  createdAt: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: Visitor;
  }
}

/** Cookie httpOnly (inacessível a JavaScript → não pode ser roubado por XSS). */
const cookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: isProd,
  sameSite: 'lax',
  path: '/',
  maxAge: COOKIE_DAYS * 24 * 3600 * 1000,
});

function setCookie(res: Response, id: string) {
  const token = jwt.sign({ sub: id }, env.JWT_SECRET, { expiresIn: `${COOKIE_DAYS}d`, algorithm: 'HS256' });
  res.cookie(VISITOR_COOKIE, token, cookieOptions());
}

export function clearVisitor(res: Response) {
  const { maxAge: _m, ...opts } = cookieOptions();
  res.clearCookie(VISITOR_COOKIE, opts);
}

async function resolveVisitor(req: Request): Promise<Visitor | null> {
  const token = req.cookies?.[VISITOR_COOKIE];
  if (!token || typeof token !== 'string') return null;
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    return null;
  }
  if (typeof payload.sub !== 'string' || !/^[0-9a-f-]{36}$/i.test(payload.sub)) return null;
  // atualiza "visto por último" no máximo uma vez por dia (usado na limpeza de inativos)
  const { rows } = await query<{ id: string; preferences: Record<string, unknown>; created_at: Date }>(
    `UPDATE users SET last_seen_at = now() WHERE id = $1 AND last_seen_at < now() - interval '1 day' RETURNING id, preferences, created_at`,
    [payload.sub],
  );
  const u = rows[0] ?? (await query<{ id: string; preferences: Record<string, unknown>; created_at: Date }>('SELECT id, preferences, created_at FROM users WHERE id = $1', [payload.sub])).rows[0];
  if (!u) return null; // dados apagados
  return { id: u.id, preferences: u.preferences, createdAt: u.created_at.toISOString() };
}

/** Limita a criação de novos visitantes por IP (evita encher o banco com identificadores). */
const newVisitorLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: env.NEW_VISITOR_HOURLY_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `nv:${ipKeyGenerator(req.ip ?? '')}`,
  message: { error: { code: 'LIMITE', message: 'Muitas requisições deste endereço. Aguarde um pouco.' } },
});

/** Garante um visitante: usa o do cookie ou cria um novo (sem pedir nada à pessoa). */
export async function requireVisitor(req: Request, res: Response, next: NextFunction) {
  const existing = await resolveVisitor(req);
  if (existing) {
    req.user = existing;
    return next();
  }
  newVisitorLimiter(req, res, async (err?: unknown) => {
    if (err) return next(err);
    try {
      const { rows } = await query<{ id: string; preferences: Record<string, unknown>; created_at: Date }>(
        'INSERT INTO users DEFAULT VALUES RETURNING id, preferences, created_at',
      );
      req.user = { id: rows[0].id, preferences: rows[0].preferences, createdAt: rows[0].created_at.toISOString() };
      setCookie(res, rows[0].id);
      next();
    } catch (e) {
      next(e);
    }
  });
}

/** Identifica o visitante se já existir, sem criar um novo (para leituras públicas). */
export async function optionalVisitor(req: Request, _res: Response, next: NextFunction) {
  req.user = (await resolveVisitor(req)) ?? undefined;
  next();
}

/** Apaga visitantes sem atividade há mais de VISITOR_RETENTION_DAYS (com todo o histórico, em cascata). */
export async function purgeInactiveVisitors() {
  const { rowCount } = await query(`DELETE FROM users WHERE last_seen_at < now() - make_interval(days => $1)`, [env.VISITOR_RETENTION_DAYS]);
  return rowCount ?? 0;
}
