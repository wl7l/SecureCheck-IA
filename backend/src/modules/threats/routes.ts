import { Router } from 'express';
import { z } from 'zod';
import { query } from '../../db/pool.js';
import { getFeeds, SOURCES } from './feeds.js';

const router = Router();

/** Orientações de órgãos e fontes oficiais (links verificados em 04/12/2026). */
export const GUIDANCE = {
  verifiedAt: '2026-12-04',
  items: [
    { title: 'Cartilha de Segurança para Internet', org: 'CERT.br / NIC.br', url: 'https://cartilha.cert.br/', description: 'Fascículos gratuitos sobre golpes, senhas, privacidade, celulares e compras online.' },
    { title: 'Registrato', org: 'Banco Central do Brasil', url: 'https://www.bcb.gov.br/cidadaniafinanceira/registrato', description: 'Consulte contas, chaves Pix e empréstimos registrados no seu CPF.' },
    { title: 'Valores a Receber (e alerta de golpes)', org: 'Banco Central do Brasil', url: 'https://www.bcb.gov.br/meubc/valores-a-receber', description: 'A única consulta oficial de valores esquecidos. O BC não envia links nem pede dados por mensagem.' },
    { title: 'Celular Seguro', org: 'Governo Federal (gov.br)', url: 'https://www.gov.br/celularseguro', description: 'Programa para bloquear rapidamente linha, aparelho e apps bancários em caso de roubo ou perda.' },
    { title: 'Autoridade Nacional de Proteção de Dados', org: 'ANPD', url: 'https://www.gov.br/anpd/pt-br', description: 'Direitos previstos na LGPD e canal de reclamações sobre uso indevido de dados pessoais.' },
    { title: 'Denúncias de crimes na internet', org: 'SaferNet Brasil', url: 'https://new.safernet.org.br/denuncie', description: 'Canal anônimo para denunciar crimes contra direitos humanos na internet e obter orientação.' },
    { title: 'Reclamações contra empresas', org: 'consumidor.gov.br', url: 'https://www.consumidor.gov.br/', description: 'Plataforma pública para registrar reclamações sobre compras e serviços.' },
    { title: 'Antifraude', org: 'FEBRABAN', url: 'https://portal.febraban.org.br/AntiFraude/', description: 'Orientações dos bancos sobre os golpes financeiros mais comuns.' },
  ],
};

router.get('/news', async (req, res) => {
  const f = z.object({ lang: z.enum(['pt', 'en', 'all']).default('all'), tag: z.string().max(40).optional(), limit: z.coerce.number().int().min(1).max(60).default(30) }).parse(req.query);
  const data = await getFeeds();
  const items = data.items.filter((i) => (f.lang === 'all' || i.lang === f.lang) && (!f.tag || i.tags.includes(f.tag))).slice(0, f.limit);
  res.setHeader('Cache-Control', 'public, max-age=600');
  res.json({ items, sources: data.status, updatedAt: new Date(data.at).toISOString(), catalog: SOURCES.map(({ id, name, site, lang, kind }) => ({ id, name, site, lang, kind })) });
});

router.get('/guidance', (_req, res) => res.json(GUIDANCE));

/** Estatísticas reais e agregadas (anônimas) das análises feitas na plataforma nos últimos 30 dias. */
router.get('/stats', async (_req, res) => {
  const [byVerdict, byType, threatTypes, daily] = await Promise.all([
    query<{ verdict: string; n: string }>("SELECT verdict, count(*) AS n FROM analyses WHERE created_at > now() - interval '30 days' GROUP BY verdict"),
    query<{ content_type: string; n: string; risky: string }>(
      "SELECT content_type, count(*) AS n, count(*) FILTER (WHERE verdict <> 'safe') AS risky FROM analyses WHERE created_at > now() - interval '30 days' GROUP BY content_type",
    ),
    query<{ t: string; n: string }>(
      "SELECT t, count(*) AS n FROM analyses, jsonb_array_elements_text(result->'threatTypes') AS t WHERE created_at > now() - interval '30 days' GROUP BY t ORDER BY n DESC LIMIT 8",
    ),
    query<{ d: string; total: string; risky: string }>(
      `SELECT to_char(day, 'YYYY-MM-DD') AS d, count(a.id) AS total, count(a.id) FILTER (WHERE a.verdict = 'high_risk') AS risky
         FROM generate_series((now() - interval '13 days')::date, now()::date, interval '1 day') AS day
         LEFT JOIN analyses a ON a.created_at >= day AND a.created_at < day + interval '1 day'
        GROUP BY day ORDER BY day`,
    ),
  ]);
  const v = Object.fromEntries(byVerdict.rows.map((r) => [r.verdict, Number(r.n)]));
  res.json({
    period: '30 dias',
    generatedAt: new Date().toISOString(),
    totals: { safe: v.safe ?? 0, suspicious: v.suspicious ?? 0, high_risk: v.high_risk ?? 0 },
    byType: byType.rows.map((r) => ({ type: r.content_type, total: Number(r.n), risky: Number(r.risky) })),
    threatTypes: threatTypes.rows.map((r) => ({ type: r.t, total: Number(r.n) })),
    daily: daily.rows.map((r) => ({ date: r.d, total: Number(r.total), highRisk: Number(r.risky) })),
  });
});

export default router;
