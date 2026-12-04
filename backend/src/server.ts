import { createApp } from './app.js';
import { env } from './config/env.js';
import { migrate } from './db/migrate.js';
import { pool, query } from './db/pool.js';
import { getAi } from './modules/ai/index.js';
import { shutdownOcr } from './modules/analysis/extract.js';
import { purgeInactiveVisitors } from './middleware/visitor.js';

async function main() {
  // mensagens reais têm emojis e caracteres de outros alfabetos: o banco precisa ser UTF-8
  const { rows } = await query<{ enc: string }>('SELECT pg_encoding_to_char(encoding) AS enc FROM pg_database WHERE datname = current_database()');
  if (rows[0]?.enc !== 'UTF8') {
    throw new Error(`o banco de dados usa a codificação ${rows[0]?.enc}; crie-o com UTF8 (em desenvolvimento: apague backend/.devdb e rode npm run db:dev de novo)`);
  }
  await migrate((m) => console.log(`[db] ${m}`));
  const app = createApp();
  const server = app.listen(env.PORT, () => {
    const ai = getAi();
    console.log(`[api] SecureCheck ouvindo em http://localhost:${env.PORT}`);
    console.log(`[api] IA: ${ai ? ai.label : 'NÃO CONFIGURADA (análises usarão só a inspeção local)'}`);
  });
  // privacidade: dados de visitantes inativos são apagados (na inicialização e uma vez por dia)
  const purge = () =>
    purgeInactiveVisitors()
      .then((n) => n && console.log(`[db] ${n} visitante(s) inativo(s) há mais de ${env.VISITOR_RETENTION_DAYS} dias apagado(s)`))
      .catch((e) => console.error('[db] falha na limpeza de inativos:', e.message));
  purge();
  const purgeTimer = setInterval(purge, 24 * 3600 * 1000);
  purgeTimer.unref();

  // análises com IA e OCR podem demorar
  server.requestTimeout = 180_000;

  const stop = async () => {
    console.log('[api] encerrando…');
    clearInterval(purgeTimer);
    server.close();
    await shutdownOcr();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((e) => {
  console.error('[api] falha ao iniciar:', e.message);
  process.exit(1);
});
