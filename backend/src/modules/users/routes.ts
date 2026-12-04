/**
 * "Meus dados" do visitante anônimo: preferências, exportação e exclusão.
 * Não existe conta, nome, e-mail ou senha.
 */
import { Router } from 'express';
import { z } from 'zod';
import { clearVisitor, optionalVisitor, requireVisitor } from '../../middleware/visitor.js';
import { query } from '../../db/pool.js';
import { env } from '../../config/env.js';
import { preferencesSchema, publicPreferences } from './preferences.js';

const router = Router();

/** Situação do visitante (não cria um novo só por consultar). */
router.get('/', optionalVisitor, (req, res) => {
  res.json({
    visitor: req.user ? { since: req.user.createdAt, preferences: publicPreferences(req.user.preferences) } : null,
    retentionDays: env.VISITOR_RETENTION_DAYS,
  });
});

router.put('/preferences', requireVisitor, async (req, res) => {
  const prefs = preferencesSchema.parse(req.body);
  await query('UPDATE users SET preferences = $1, updated_at = now() WHERE id = $2', [JSON.stringify(prefs), req.user!.id]);
  res.json({ preferences: publicPreferences(prefs) });
});

/** Portabilidade (LGPD art. 18): baixa tudo o que está guardado para este navegador, em JSON. */
router.get('/export', requireVisitor, async (req, res) => {
  const id = req.user!.id;
  const [analyses, quizzes, lessons] = await Promise.all([
    query('SELECT id, content_type, verdict, risk_score, title, summary, engine, result, input_meta, created_at FROM analyses WHERE user_id = $1 ORDER BY created_at DESC', [id]),
    query('SELECT id, category, difficulty, source, total, correct, status, created_at, finished_at FROM quiz_attempts WHERE user_id = $1 ORDER BY created_at DESC', [id]),
    query('SELECT lesson_id, completed_at FROM lesson_progress WHERE user_id = $1', [id]),
  ]);
  res.setHeader('Content-Disposition', 'attachment; filename="securecheck-meus-dados.json"');
  res.json({
    exportedAt: new Date().toISOString(),
    since: req.user!.createdAt,
    preferences: publicPreferences(req.user!.preferences),
    analyses: analyses.rows,
    quizzes: quizzes.rows,
    lessons: lessons.rows,
  });
});

/** Apaga TODOS os dados deste navegador (histórico, quizzes, progresso e preferências). */
router.delete('/', requireVisitor, async (req, res) => {
  z.object({ confirm: z.literal('APAGAR', { message: 'Digite APAGAR para confirmar.' }) }).parse(req.body);
  await query('DELETE FROM users WHERE id = $1', [req.user!.id]);
  clearVisitor(res);
  res.json({ ok: true });
});

export default router;
