import pg from 'pg';
import { env } from '../config/env.js';

/**
 * Pool de conexões. Todas as consultas usam parâmetros ($1, $2...) — nunca concatenação de strings —
 * o que elimina SQL Injection por construção.
 */
export const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
  max: 10,
  idleTimeoutMillis: 30_000,
});

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  return pool.query<T>(text, params);
}
