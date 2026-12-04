import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool } from './pool.js';

const here = path.dirname(fileURLToPath(import.meta.url));
/** Os .sql ficam em src/db/migrations; no build (dist) procuramos o mesmo caminho a partir da raiz. */
const candidates = [path.join(here, 'migrations'), path.resolve(here, '../../src/db/migrations')];

/** Aplica, em ordem e dentro de transações, as migrations ainda não executadas. */
export async function migrate(log: (m: string) => void = () => {}) {
  let dir = '';
  let files: string[] = [];
  for (const c of candidates) {
    try {
      files = (await readdir(c)).filter((f) => f.endsWith('.sql')).sort();
      dir = c;
      if (files.length) break;
    } catch {
      /* tenta o próximo */
    }
  }
  if (!files.length) throw new Error('Nenhuma migration encontrada');

  const client = await pool.connect();
  try {
    await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
    // impede duas instâncias migrando ao mesmo tempo
    await client.query('SELECT pg_advisory_lock(728001)');
    const done = new Set((await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(path.join(dir, f), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
        await client.query('COMMIT');
        log(`migration aplicada: ${f}`);
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock(728001)').catch(() => {});
    client.release();
  }
}
