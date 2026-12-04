import { query } from '../../db/pool.js';
import { redact } from '../../lib/redact.js';
import type { AnalysisResult, ContentType, Verdict } from './types.js';

export interface AnalysisRow {
  id: string;
  content_type: ContentType;
  verdict: Verdict;
  risk_score: number;
  title: string;
  summary: string;
  engine: string;
  result: AnalysisResult;
  input_meta: Record<string, unknown>;
  created_at: Date;
}

/** Aplica o mascaramento de dados pessoais em todas as strings do resultado. */
export function deepRedact<T>(v: T): T {
  if (typeof v === 'string') return redact(v) as T;
  if (Array.isArray(v)) return v.map(deepRedact) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) out[k] = k === 'sha256' ? val : deepRedact(val);
    return out as T;
  }
  return v;
}

export async function saveAnalysis(userId: string, type: ContentType, title: string, result: AnalysisResult, meta: Record<string, unknown>) {
  const safe = deepRedact(result);
  const { rows } = await query<AnalysisRow>(
    `INSERT INTO analyses (user_id, content_type, verdict, risk_score, title, summary, engine, result, input_meta)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
    [userId, type, safe.verdict, safe.riskScore, redact(title).slice(0, 160), safe.summary, safe.engine.slice(0, 60), JSON.stringify(safe), JSON.stringify(meta)],
  );
  return toDto(rows[0]);
}

export function toDto(r: AnalysisRow) {
  return {
    id: r.id,
    contentType: r.content_type,
    verdict: r.verdict,
    riskScore: r.risk_score,
    title: r.title,
    summary: r.summary,
    engine: r.engine,
    result: r.result,
    inputMeta: r.input_meta,
    createdAt: r.created_at.toISOString(),
  };
}
export type AnalysisDto = ReturnType<typeof toDto>;

export interface ListFilters {
  q?: string;
  verdict?: Verdict;
  type?: ContentType;
  from?: string;
  to?: string;
}

/** Monta o WHERE com parâmetros posicionais (sem concatenar valores do usuário no SQL). */
export function buildWhere(userId: string, f: ListFilters) {
  const where = ['user_id = $1'];
  const params: unknown[] = [userId];
  if (f.verdict) {
    params.push(f.verdict);
    where.push(`verdict = $${params.length}`);
  }
  if (f.type) {
    params.push(f.type);
    where.push(`content_type = $${params.length}`);
  }
  if (f.from) {
    params.push(f.from);
    where.push(`created_at >= $${params.length}::date`);
  }
  if (f.to) {
    params.push(f.to);
    where.push(`created_at < ($${params.length}::date + 1)`);
  }
  if (f.q) {
    params.push(`%${f.q.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
    where.push(`(title ILIKE $${params.length} OR summary ILIKE $${params.length})`);
  }
  return { sql: where.join(' AND '), params };
}

export async function listAnalyses(userId: string, f: ListFilters, page: number, pageSize: number) {
  const { sql, params } = buildWhere(userId, f);
  const [items, total] = await Promise.all([
    query<AnalysisRow>(`SELECT * FROM analyses WHERE ${sql} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, pageSize, (page - 1) * pageSize]),
    query<{ n: string }>(`SELECT count(*) AS n FROM analyses WHERE ${sql}`, params),
  ]);
  return { items: items.rows.map(toDto), total: Number(total.rows[0].n), page, pageSize };
}

export async function getAnalysis(userId: string, id: string) {
  const { rows } = await query<AnalysisRow>('SELECT * FROM analyses WHERE id = $1 AND user_id = $2', [id, userId]);
  return rows[0] ? toDto(rows[0]) : null;
}
