import { Router } from 'express';
import { z } from 'zod';
import { requireVisitor } from '../../middleware/visitor.js';
import { aiLimiter } from '../../middleware/security.js';
import { AppError, notFound } from '../../lib/errors.js';
import { query } from '../../db/pool.js';
import { library } from '../library/content.js';
import { QUIZ_CATEGORIES, generateQuiz, lessonsForCategory, performance, type StoredQuestion } from './service.js';

const router = Router();
router.use(requireVisitor);

interface AttemptRow {
  id: string;
  category: string;
  difficulty: string;
  source: string;
  questions: StoredQuestion[];
  answers: (number | null)[] | null;
  total: number;
  correct: number | null;
  status: 'in_progress' | 'finished';
  feedback: unknown;
  created_at: Date;
  finished_at: Date | null;
}

/** Versão da questão SEM gabarito (para enviar enquanto o quiz está em andamento). */
const publicQ = (q: StoredQuestion) => ({ id: q.id, stem: q.stem, options: q.options, topic: q.topic });

router.get('/categories', (_req, res) => res.json({ categories: QUIZ_CATEGORIES }));

router.post('/', aiLimiter, async (req, res) => {
  const body = z
    .object({
      category: z.enum(QUIZ_CATEGORIES.map((c) => c.id) as [string, ...string[]]),
      difficulty: z.enum(['facil', 'medio', 'dificil']),
      count: z.union([z.literal(5), z.literal(10), z.literal(15)]),
    })
    .parse(req.body);
  const quiz = await generateQuiz(body.category as never, body.difficulty, body.count);
  const { rows } = await query<{ id: string }>(
    'INSERT INTO quiz_attempts (user_id, category, difficulty, source, questions, answers, total) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id',
    [req.user!.id, body.category, body.difficulty, quiz.source.slice(0, 60), JSON.stringify(quiz.questions), JSON.stringify(quiz.questions.map(() => null)), quiz.questions.length],
  );
  res.status(201).json({ id: rows[0].id, category: body.category, difficulty: body.difficulty, source: quiz.source, note: quiz.note, questions: quiz.questions.map(publicQ) });
});

async function loadAttempt(userId: string, id: string) {
  const { rows } = await query<AttemptRow>('SELECT * FROM quiz_attempts WHERE id = $1 AND user_id = $2', [id, userId]);
  if (!rows[0]) throw notFound('Quiz não encontrado.');
  return rows[0];
}

/** Responde uma questão: a resposta fica registrada (não pode ser trocada) e a explicação é liberada. */
router.post('/:id/answer', async (req, res) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
  const body = z.object({ index: z.number().int().min(0).max(14), choice: z.number().int().min(0).max(4) }).parse(req.body);
  const a = await loadAttempt(req.user!.id, id);
  if (a.status === 'finished') throw new AppError(409, 'Este quiz já foi finalizado.', 'QUIZ_FINALIZADO');
  const q = a.questions[body.index];
  if (!q) throw notFound('Questão não encontrada.');
  const answers = a.answers ?? a.questions.map(() => null);
  if (answers[body.index] == null) {
    answers[body.index] = body.choice;
    await query('UPDATE quiz_attempts SET answers = $1 WHERE id = $2', [JSON.stringify(answers), a.id]);
  }
  const chosen = answers[body.index]!;
  res.json({ index: body.index, choice: chosen, correctIndex: q.correct, correct: chosen === q.correct, explanation: q.explanation });
});

function buildResult(a: AttemptRow) {
  const answers = a.answers ?? [];
  const review = a.questions
    .map((q, i) => ({ index: i, stem: q.stem, options: q.options, chosen: answers[i] ?? null, correctIndex: q.correct, explanation: q.explanation, topic: q.topic, lessonId: q.lessonId }))
    .filter((r) => r.chosen !== r.correctIndex);
  const correct = a.questions.length - review.length;
  const pct = a.questions.length ? Math.round((correct / a.questions.length) * 100) : 0;
  // recomenda as lições ligadas às questões erradas (ou da categoria, se acertou tudo)
  const lessonIds = [...new Set(review.map((r) => r.lessonId).filter(Boolean) as string[])];
  const recIds = lessonIds.length ? lessonIds : lessonsForCategory(a.category).slice(0, 2);
  const recommendations = recIds
    .map((lid) => library.lessons.find((l) => l.id === lid))
    .filter(Boolean)
    .slice(0, 4)
    .map((l) => ({ id: l!.id, title: l!.title }));
  return { correct, wrong: review.length, total: a.questions.length, percentage: pct, performance: performance(pct), review, recommendations };
}

router.post('/:id/finish', async (req, res) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
  const a = await loadAttempt(req.user!.id, id);
  if (a.status !== 'finished') {
    const result = buildResult(a);
    await query("UPDATE quiz_attempts SET status = 'finished', correct = $1, feedback = $2, finished_at = now() WHERE id = $3", [result.correct, JSON.stringify(result), a.id]);
    return res.json({ id: a.id, category: a.category, difficulty: a.difficulty, source: a.source, ...result });
  }
  res.json({ id: a.id, category: a.category, difficulty: a.difficulty, source: a.source, ...buildResult(a) });
});

router.get('/history', async (req, res) => {
  const { rows } = await query<AttemptRow>(
    "SELECT id, category, difficulty, source, total, correct, status, created_at, finished_at FROM quiz_attempts WHERE user_id = $1 AND status = 'finished' ORDER BY finished_at DESC LIMIT 50",
    [req.user!.id],
  );
  const stats = await query<{ category: string; attempts: string; avg_pct: string; best_pct: string }>(
    `SELECT category, count(*) AS attempts, round(avg(correct::numeric * 100 / total)) AS avg_pct, round(max(correct::numeric * 100 / total)) AS best_pct
       FROM quiz_attempts WHERE user_id = $1 AND status = 'finished' AND total > 0 GROUP BY category`,
    [req.user!.id],
  );
  res.json({
    attempts: rows.map((r) => ({ id: r.id, category: r.category, difficulty: r.difficulty, source: r.source, total: r.total, correct: r.correct, percentage: r.total ? Math.round(((r.correct ?? 0) / r.total) * 100) : 0, finishedAt: r.finished_at?.toISOString() })),
    byCategory: stats.rows.map((s) => ({ category: s.category, attempts: Number(s.attempts), average: Number(s.avg_pct), best: Number(s.best_pct) })),
  });
});

router.get('/:id', async (req, res) => {
  const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
  const a = await loadAttempt(req.user!.id, id);
  if (a.status === 'finished') return res.json({ id: a.id, status: a.status, category: a.category, difficulty: a.difficulty, source: a.source, ...buildResult(a) });
  // em andamento: só devolve gabarito das já respondidas
  res.json({
    id: a.id,
    status: a.status,
    category: a.category,
    difficulty: a.difficulty,
    source: a.source,
    questions: a.questions.map(publicQ),
    answered: (a.answers ?? []).map((c, i) => (c == null ? null : { choice: c, correctIndex: a.questions[i].correct, correct: c === a.questions[i].correct, explanation: a.questions[i].explanation })),
  });
});

export default router;
