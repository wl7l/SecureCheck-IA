import { Router } from 'express';
import { z } from 'zod';
import { optionalVisitor, requireVisitor } from '../../middleware/visitor.js';
import { notFound } from '../../lib/errors.js';
import { query } from '../../db/pool.js';
import { library, lessonById } from './content.js';

const router = Router();

const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Lista pública (com progresso quando o usuário está logado). */
router.get('/', optionalVisitor, async (req, res) => {
  const f = z
    .object({ q: z.string().trim().max(80).optional(), category: z.string().max(40).optional(), difficulty: z.enum(['iniciante', 'intermediario', 'avancado']).optional() })
    .parse(req.query);
  const done = new Set<string>();
  if (req.user) {
    const { rows } = await query<{ lesson_id: string }>('SELECT lesson_id FROM lesson_progress WHERE user_id = $1', [req.user.id]);
    rows.forEach((r) => done.add(r.lesson_id));
  }
  const q = f.q ? norm(f.q) : '';
  const lessons = library.lessons
    .filter((l) => (!f.category || l.category === f.category) && (!f.difficulty || l.difficulty === f.difficulty) && (!q || norm(l.title + ' ' + l.plain).includes(q)))
    .map(({ id, title, category, difficulty, minutes, summary, image }) => ({ id, title, category, difficulty, minutes, summary, image, completed: done.has(id) }));
  res.json({
    categories: library.categories.map((c) => {
      const all = library.lessons.filter((l) => l.category === c.id);
      return { ...c, total: all.length, completed: all.filter((l) => done.has(l.id)).length };
    }),
    lessons,
    progress: { total: library.lessons.length, completed: library.lessons.filter((l) => done.has(l.id)).length },
  });
});

router.get('/:id', optionalVisitor, async (req, res) => {
  const lesson = lessonById(String(req.params.id));
  if (!lesson) throw notFound('Material não encontrado.');
  let completed = false;
  if (req.user) {
    const { rowCount } = await query('SELECT 1 FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2', [req.user.id, lesson.id]);
    completed = Boolean(rowCount);
  }
  const idx = library.lessons.indexOf(lesson);
  const { plain: _p, ...rest } = lesson;
  res.json({
    ...rest,
    completed,
    category: library.categories.find((c) => c.id === lesson.category),
    next: library.lessons[idx + 1] ? { id: library.lessons[idx + 1].id, title: library.lessons[idx + 1].title } : null,
    prev: library.lessons[idx - 1] ? { id: library.lessons[idx - 1].id, title: library.lessons[idx - 1].title } : null,
  });
});

router.put('/:id/progress', requireVisitor, async (req, res) => {
  const lesson = lessonById(String(req.params.id));
  if (!lesson) throw notFound('Material não encontrado.');
  const { completed } = z.object({ completed: z.boolean() }).parse(req.body);
  if (completed) await query('INSERT INTO lesson_progress (user_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user!.id, lesson.id]);
  else await query('DELETE FROM lesson_progress WHERE user_id = $1 AND lesson_id = $2', [req.user!.id, lesson.id]);
  res.json({ ok: true, completed });
});

export default router;
