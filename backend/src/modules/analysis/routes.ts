import { Router, type Request } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { requireVisitor } from '../../middleware/visitor.js';
import { aiLimiter } from '../../middleware/security.js';
import { badRequest, notFound } from '../../lib/errors.js';
import { cleanText, shortLabel } from '../../lib/redact.js';
import type { Part } from '../ai/index.js';
import { inspectText } from './heuristics.js';
import { EXEC_EXT, inspectFile } from './fileInspector.js';
import { extractDocx, extractPdf, ocrImage, type Extraction } from './extract.js';
import { runAnalysis } from './engine.js';
import { getAnalysis, listAnalyses, saveAnalysis, buildWhere, toDto, type AnalysisRow } from './repository.js';
import { analysisPdf, historyPdf } from './report.js';
import { query } from '../../db/pool.js';
import { TYPE_LABEL, VERDICT_LABEL } from './types.js';

const router = Router();
router.use(requireVisitor);

// ------------------------------------------------------------------ uploads
const DOC_EXT = ['pdf', 'txt', 'csv', 'log', 'eml', 'html', 'htm', 'rtf', 'docx', 'docm', 'doc', 'xlsx', 'xlsm', 'xls', 'pptx', 'pptm', 'zip', 'rar', '7z'];
const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'];
/** Executáveis são aceitos SÓ para inspeção estática de bytes (nunca executados nem salvos). */
export const ALLOWED_EXT = new Set([...DOC_EXT, ...IMG_EXT, ...EXEC_EXT]);
const AI_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);

const upload = (images: boolean) =>
  multer({
    storage: multer.memoryStorage(), // nada é gravado em disco
    limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1, fields: 4, fieldSize: 4000 },
    fileFilter: (_req, file, cb) => {
      const name = Buffer.from(file.originalname, 'latin1').toString('utf8');
      file.originalname = name;
      const ext = name.toLowerCase().split('.').pop() ?? '';
      const allowed = images ? IMG_EXT.includes(ext) : ALLOWED_EXT.has(ext);
      if (!allowed) return cb(badRequest(images ? 'Envie uma imagem PNG, JPG, WEBP ou GIF.' : `Formato .${ext} não suportado.`));
      cb(null, true);
    },
  }).single('file');

const easy = (req: Request) => Boolean((req.user!.preferences as { easyMode?: boolean }).easyMode);
const contextField = z.string().max(1000).optional().transform((s) => (s ? cleanText(s) : undefined));

// ------------------------------------------------------------------ texto
router.post('/text', aiLimiter, async (req, res) => {
  const body = z.object({ text: z.string().trim().min(3, 'Cole o conteúdo que deseja analisar.').max(20_000, 'Texto muito longo (máx. 20.000 caracteres).'), context: contextField }).parse(req.body);
  const text = cleanText(body.text);
  const local = inspectText(text);
  const result = await runAnalysis({ contentType: 'text', text, attachments: [], local, userContext: body.context, easyMode: easy(req) });
  const saved = await saveAnalysis(req.user!.id, 'text', shortLabel(text), result, { chars: text.length, links: local.urls.length });
  res.status(201).json(saved);
});

// ------------------------------------------------------------------ arquivos e imagens
async function analyzeUpload(req: Request, mode: 'file' | 'image') {
  const f = req.file;
  if (!f) throw badRequest('Selecione um arquivo.');
  if (!f.size) throw badRequest('O arquivo está vazio.');
  const context = contextField.parse(req.body?.context);
  const rep = inspectFile(f.buffer, f.originalname, f.mimetype);
  // Verificação do tipo REAL (magic bytes), não só da extensão/MIME declarado
  if (mode === 'image' && rep.kind !== 'image') throw badRequest(`O arquivo não é uma imagem válida (conteúdo real: ${rep.realType}).`);

  const attachments: Part[] = [];
  const limitations: string[] = [];
  let extraction: Extraction = { text: '', method: 'nenhum' };
  try {
    if (rep.kind === 'image') {
      if (AI_IMAGE_MIMES.has(rep.mime) && f.size <= 5 * 1024 * 1024) attachments.push({ type: 'image', mime: rep.mime as 'image/png', data: f.buffer.toString('base64') });
      else limitations.push('A imagem não pôde ser enviada para a IA (formato ou tamanho); foi usado apenas o texto reconhecido por OCR.');
      extraction = await ocrImage(f.buffer);
    } else if (rep.kind === 'pdf') {
      extraction = await extractPdf(f.buffer);
      if (f.size <= 8 * 1024 * 1024) attachments.push({ type: 'pdf', data: f.buffer.toString('base64') });
    } else if (rep.kind === 'docx') {
      extraction = await extractDocx(f.buffer);
    } else if (rep.kind === 'text') {
      extraction = { text: f.buffer.toString('utf8', 0, Math.min(f.size, 200_000)), method: 'texto' };
    } else {
      limitations.push('O conteúdo deste tipo de arquivo não é lido nem executado; a análise se baseia na inspeção estrutural dos bytes.');
    }
  } catch (e) {
    limitations.push(`Não foi possível extrair o conteúdo do arquivo (${(e as Error).message}).`);
  }
  if (extraction.note) limitations.push(extraction.note);
  if (extraction.text && rep.kind !== 'text') {
    // aplica as heurísticas de texto ao conteúdo extraído
    const t = inspectText(extraction.text);
    rep.redFlags.push(...t.redFlags.filter((x) => !rep.redFlags.includes(x)));
    rep.urls.push(...t.urls);
    rep.risk = Math.min(100, rep.risk + Math.round(t.risk * 0.7));
    rep.injection ||= t.injection;
  }

  const result = await runAnalysis({
    contentType: mode,
    text: cleanText(extraction.text),
    attachments,
    local: rep,
    userContext: context,
    easyMode: easy(req),
    limitations,
    extraction: { method: extraction.method, chars: extraction.text.length, note: extraction.note },
  });
  return saveAnalysis(req.user!.id, mode, f.originalname, result, { fileName: shortLabel(f.originalname, 120), size: f.size, realType: rep.realType, declaredMime: f.mimetype, sha256: rep.sha256 });
}

router.post('/file', aiLimiter, upload(false), async (req, res) => {
  res.status(201).json(await analyzeUpload(req, 'file'));
});
router.post('/image', aiLimiter, upload(true), async (req, res) => {
  res.status(201).json(await analyzeUpload(req, 'image'));
});

// ------------------------------------------------------------------ histórico
const filtersSchema = z.object({
  q: z.string().trim().max(100).optional(),
  verdict: z.enum(['safe', 'suspicious', 'high_risk']).optional(),
  type: z.enum(['text', 'file', 'image', 'link']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

router.get('/', async (req, res) => {
  const f = filtersSchema.extend({ page: z.coerce.number().int().min(1).default(1), pageSize: z.coerce.number().int().min(1).max(50).default(10) }).parse(req.query);
  res.json(await listAnalyses(req.user!.id, f, f.page, f.pageSize));
});

async function exportRows(req: Request) {
  const f = filtersSchema.parse(req.query);
  const { sql, params } = buildWhere(req.user!.id, f);
  const { rows } = await query<AnalysisRow>(`SELECT * FROM analyses WHERE ${sql} ORDER BY created_at DESC LIMIT 1000`, params);
  const parts = [f.verdict && `classificação ${VERDICT_LABEL[f.verdict]}`, f.type && `tipo ${TYPE_LABEL[f.type]}`, f.from && `desde ${f.from}`, f.to && `até ${f.to}`, f.q && `busca "${f.q}"`].filter(Boolean);
  return { items: rows.map(toDto), label: parts.length ? `(filtros: ${parts.join(', ')})` : '(todas)' };
}

/** CSV com proteção contra "CSV injection" (células iniciadas por = + - @). */
const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

router.get('/export.csv', async (req, res) => {
  const { items } = await exportRows(req);
  const header = ['id', 'data', 'tipo', 'classificacao', 'risco_estimado', 'conteudo', 'resumo', 'motor'];
  const lines = items.map((a) => [a.id, a.createdAt, TYPE_LABEL[a.contentType], VERDICT_LABEL[a.verdict], a.riskScore, a.title, a.summary, a.engine].map(csvCell).join(';'));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="securecheck-historico.csv"');
  res.send('﻿' + [header.join(';'), ...lines].join('\r\n'));
});

router.get('/export.pdf', async (req, res) => {
  const { items, label } = await exportRows(req);
  historyPdf(res, items, label);
});

const idParam = z.object({ id: z.string().uuid('Identificador inválido.') });

router.get('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const a = await getAnalysis(req.user!.id, id);
  if (!a) throw notFound('Análise não encontrada.');
  res.json(a);
});

router.get('/:id/report.pdf', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const a = await getAnalysis(req.user!.id, id);
  if (!a) throw notFound('Análise não encontrada.');
  analysisPdf(res, a);
});

router.delete('/:id', async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { rowCount } = await query('DELETE FROM analyses WHERE id = $1 AND user_id = $2', [id, req.user!.id]);
  if (!rowCount) throw notFound('Análise não encontrada.');
  res.json({ ok: true });
});

router.delete('/', async (req, res) => {
  z.object({ confirm: z.literal('APAGAR') }).parse(req.body);
  const { rowCount } = await query('DELETE FROM analyses WHERE user_id = $1', [req.user!.id]);
  res.json({ ok: true, deleted: rowCount });
});

export default router;
