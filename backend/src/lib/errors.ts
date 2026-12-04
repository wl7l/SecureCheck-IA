import type { ErrorRequestHandler, Request, Response, NextFunction, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';

/** Erro "esperado": a mensagem pode ser mostrada ao usuário. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'ERRO',
    public details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (m: string, details?: unknown) => new AppError(400, m, 'REQUISICAO_INVALIDA', details);
export const forbidden = (m = 'Acesso negado.') => new AppError(403, m, 'ACESSO_NEGADO');
export const notFound = (m = 'Não encontrado.') => new AppError(404, m, 'NAO_ENCONTRADO');

/** Envolve handlers assíncronos para que exceções cheguem ao tratador de erros (Express 5 já faz isso, mas fica explícito). */
export const ah =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) =>
    Promise.resolve(fn(req, res, next)).catch(next);

/**
 * Tratamento seguro de erros: o cliente recebe uma mensagem amigável e um código;
 * detalhes internos (stack, SQL, chaves) ficam só no log do servidor.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: { code: 'VALIDACAO', message: 'Dados inválidos. Confira os campos.', fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) },
    });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Arquivo grande demais.' : 'Envio de arquivo inválido.';
    return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: { code: err.code, message } });
  }
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'MUITO_GRANDE', message: 'Conteúdo grande demais.' } });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'JSON_INVALIDO', message: 'JSON inválido.' } });
  }
  console.error(`[erro] ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({ error: { code: 'ERRO_INTERNO', message: 'Algo deu errado do nosso lado. Tente novamente em instantes.' } });
};
