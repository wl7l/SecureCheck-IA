import { Router } from 'express';
import { optionalVisitor } from '../../middleware/visitor.js';
import { query } from '../../db/pool.js';
import { library } from '../library/content.js';
import { TIPS } from '../quiz/service.js';
import { toDto, type AnalysisRow } from '../analysis/repository.js';
import { getAi } from '../ai/index.js';

const router = Router();
// só consulta: não cria visitante (quem nunca usou recebe o painel zerado)
router.use(optionalVisitor);

/** Painel do visitante — todos os números vêm do banco de dados. */
router.get('/', async (req, res) => {
  const id = req.user?.id ?? '00000000-0000-0000-0000-000000000000';
  const [counts, recent, daily, lessons, quiz, types] = await Promise.all([
    query<{ verdict: string; n: string }>('SELECT verdict, count(*) AS n FROM analyses WHERE user_id = $1 GROUP BY verdict', [id]),
    query<AnalysisRow>('SELECT * FROM analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5', [id]),
    query<{ d: string; safe: string; suspicious: string; high_risk: string }>(
      `SELECT to_char(day, 'YYYY-MM-DD') AS d,
              count(a.id) FILTER (WHERE a.verdict = 'safe') AS safe,
              count(a.id) FILTER (WHERE a.verdict = 'suspicious') AS suspicious,
              count(a.id) FILTER (WHERE a.verdict = 'high_risk') AS high_risk
         FROM generate_series((now() - interval '13 days')::date, now()::date, interval '1 day') AS day
         LEFT JOIN analyses a ON a.user_id = $1 AND a.created_at >= day AND a.created_at < day + interval '1 day'
        GROUP BY day ORDER BY day`,
      [id],
    ),
    query<{ n: string }>('SELECT count(*) AS n FROM lesson_progress WHERE user_id = $1', [id]),
    query<{ attempts: string; avg: string | null }>(
      "SELECT count(*) AS attempts, round(avg(correct::numeric * 100 / NULLIF(total, 0))) AS avg FROM quiz_attempts WHERE user_id = $1 AND status = 'finished'",
      [id],
    ),
    query<{ content_type: string; n: string }>('SELECT content_type, count(*) AS n FROM analyses WHERE user_id = $1 GROUP BY content_type', [id]),
  ]);
  const c = Object.fromEntries(counts.rows.map((r) => [r.verdict, Number(r.n)]));
  const totals = { safe: c.safe ?? 0, suspicious: c.suspicious ?? 0, high_risk: c.high_risk ?? 0 };
  const total = totals.safe + totals.suspicious + totals.high_risk;
  const lessonsDone = Number(lessons.rows[0].n);
  const quizAvg = quiz.rows[0].avg == null ? null : Number(quiz.rows[0].avg);
  const lessonPct = Math.round((lessonsDone / library.lessons.length) * 100);
  // "Preparo": média entre estudo concluído e desempenho no quiz (só com dados reais)
  const readiness = quizAvg == null ? (lessonsDone ? Math.round(lessonPct / 2) : null) : Math.round((lessonPct + quizAvg) / 2);
  const day = Math.floor(Date.now() / 86400000);
  res.json({
    totals: { ...totals, total },
    byType: Object.fromEntries(types.rows.map((r) => [r.content_type, Number(r.n)])),
    daily: daily.rows.map((r) => ({ date: r.d, safe: Number(r.safe), suspicious: Number(r.suspicious), highRisk: Number(r.high_risk) })),
    recent: recent.rows.map(toDto).map(({ result: _r, ...a }) => a),
    indicators: {
      lessonsCompleted: lessonsDone,
      lessonsTotal: library.lessons.length,
      quizAttempts: Number(quiz.rows[0].attempts),
      quizAverage: quizAvg,
      readiness,
      riskyShare: total ? Math.round(((totals.suspicious + totals.high_risk) / total) * 100) : null,
    },
    tips: [0, 1, 2].map((k) => TIPS[(day + k * 7) % TIPS.length]),
    ai: { available: Boolean(getAi()), engine: getAi()?.label ?? null },
  });
});

export default router;
