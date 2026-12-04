/**
 * Banco PostgreSQL local para DESENVOLVIMENTO, sem instalar nada (usa o pacote embedded-postgres).
 * Dados ficam em backend/.devdb (ignorado pelo git). Em produção use um PostgreSQL gerenciado
 * (Supabase, Neon, Render...) e configure DATABASE_URL.
 *
 *   npm run db:dev   →   DATABASE_URL=postgres://securecheck:securecheck@localhost:5433/securecheck
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.devdb');
const fresh = !existsSync(path.join(dir, 'PG_VERSION'));
// UTF-8 explícito: no Windows o initdb usaria a codificação do sistema (WIN1252) e recusaria emojis
const pg = new EmbeddedPostgres({ databaseDir: dir, user: 'securecheck', password: 'securecheck', port: 5433, persistent: true, initdbFlags: ['--encoding=UTF8', '--locale=C'] });

if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase('securecheck');
console.log('\nPostgreSQL de desenvolvimento rodando em postgres://securecheck:securecheck@localhost:5433/securecheck');
console.log('Pressione Ctrl+C para parar.\n');

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
setInterval(() => {}, 1 << 30);
