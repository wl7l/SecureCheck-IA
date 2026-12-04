/**
 * Relatórios em PDF com a identidade visual do SecureCheck (gerados no servidor com PDFKit).
 */
import PDFDocument from 'pdfkit';
import type { Response } from 'express';
import { TYPE_LABEL, VERDICT_LABEL, type Verdict } from './types.js';
import type { AnalysisDto } from './repository.js';
import { EYE_PATH } from './eyePath.js';

// paleta do protótipo SecureCheck (rosa, roxo, quase preto)
const BRAND = '#c82a7c';
const BRAND_FROM = '#a71a5b';
const BRAND_TO = '#42153f';
const INK = '#2c051f';
const MUTED = '#7a4a68';
const VERDICT_COLOR: Record<Verdict, string> = { safe: '#15803d', suspicious: '#b45309', high_risk: '#b91c1c' };

const fmtDate = (iso: string) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });

/** PDFKit usa fontes WinAnsi: remove emojis e símbolos fora dessa faixa. */
const pdfText = (s: string) => s.replace(/[^\u0000-ÿ–—‘’“”•…€]/g, '').trim();

/** Ícone do app: olho branco sobre quadrado arredondado com o gradiente da marca. */
function appIcon(doc: PDFKit.PDFDocument, x: number, y: number, s: number) {
  doc.save();
  const grad = doc.linearGradient(x, y, x, y + s);
  grad.stop(0, BRAND_FROM).stop(1, BRAND_TO);
  doc.roundedRect(x, y, s, s, s * 0.22).fill(grad);
  const w = s * 0.74;
  const k = w / 1280;
  doc.translate(x + (s - w) / 2, y + (s - 840 * k) / 2).scale(k);
  doc.path(EYE_PATH).fill('#ffffff', 'even-odd');
  doc.restore();
}

function header(doc: PDFKit.PDFDocument, subtitle: string) {
  appIcon(doc, 50, 42, 30);
  doc.fillColor(INK).font('Helvetica-Bold').fontSize(18).text('SecureCheck', 90, 44);
  doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(subtitle, 90, 65);
  doc.moveTo(50, 88).lineTo(545, 88).lineWidth(1).strokeColor('#f0d9e6').stroke();
  doc.y = 100;
}

function footer(doc: PDFKit.PDFDocument) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // o rodapé fica abaixo da margem inferior: sem zerá-la, o PDFKit cria uma página em branco
    doc.page.margins.bottom = 0;
    doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
      `Gerado em ${fmtDate(new Date().toISOString())} • SecureCheck — ferramenta de apoio e conscientização. Não substitui a confirmação por canais oficiais. Página ${i + 1} de ${range.count}`,
      50,
      800,
      { width: 495, align: 'center', lineBreak: false },
    );
  }
}

function section(doc: PDFKit.PDFDocument, title: string, items: string[] | string) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [items].filter(Boolean);
  if (!list.length) return;
  if (doc.y > 720) doc.addPage();
  doc.moveDown(0.6).fillColor(BRAND).font('Helvetica-Bold').fontSize(11).text(title, 50);
  doc.moveDown(0.25).fillColor(INK).font('Helvetica').fontSize(9.5);
  if (Array.isArray(items)) list.forEach((t) => doc.text(`•  ${pdfText(t)}`, 58, undefined, { width: 487, paragraphGap: 2 }));
  else doc.text(pdfText(list[0]), 50, undefined, { width: 495, align: 'justify' });
}

export function analysisPdf(res: Response, a: AnalysisDto) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, info: { Title: `Relatório de análise ${a.id}`, Author: 'SecureCheck' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="securecheck-relatorio-${a.id.slice(0, 8)}.pdf"`);
  doc.pipe(res);
  header(doc, 'Relatório de análise de segurança');
  const r = a.result;

  // Identificação
  doc.fillColor(MUTED).font('Helvetica').fontSize(9);
  const meta: [string, string][] = [
    ['Identificação', a.id],
    ['Data e horário', fmtDate(a.createdAt)],
    ['Tipo de conteúdo', TYPE_LABEL[a.contentType]],
    ['Conteúdo', a.title],
    ['Motor de análise', a.engine],
  ];
  for (const [k, v] of meta) {
    doc.font('Helvetica-Bold').fillColor(INK).text(`${k}: `, 50, undefined, { continued: true }).font('Helvetica').fillColor(MUTED).text(pdfText(v), { width: 495 });
  }

  // Selo de classificação
  doc.moveDown(0.8);
  const y = doc.y;
  const color = VERDICT_COLOR[a.verdict];
  doc.roundedRect(50, y, 495, 58, 8).fill(color);
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(VERDICT_LABEL[a.verdict].toUpperCase(), 66, y + 10);
  doc.font('Helvetica').fontSize(9).text('Risco estimado (não é probabilidade estatística)', 330, y + 12, { width: 200, align: 'right' });
  doc.font('Helvetica-Bold').fontSize(18).text(`${a.riskScore}%`, 330, y + 26, { width: 200, align: 'right' });
  doc.font('Helvetica').fontSize(9.5).text(pdfText(a.summary).slice(0, 140), 66, y + 36, { width: 260, height: 18, ellipsis: true });
  doc.y = y + 70;

  section(doc, 'Explicação', r.explanation);
  section(doc, 'Elementos suspeitos encontrados', r.suspiciousElements);
  section(doc, 'Possíveis consequências', r.consequences);
  section(doc, 'Como agir agora', r.actions);
  section(doc, 'Recomendações de segurança', r.recommendations);
  section(
    doc,
    'Evidências e indicadores',
    r.evidence.map((e) => `[${{ ia: 'IA', inspecao: 'Inspeção técnica', reputacao: 'Reputação', rede: 'Rede' }[e.source]}] ${e.detail}`),
  );
  section(doc, 'Dados técnicos', [`Tipo real detectado: ${r.technical.realType}`, `Pontuação técnica local: ${r.technical.localScore}/100`, ...r.technical.facts.slice(0, 10)]);
  section(doc, 'Limitações desta análise', r.limitations);
  footer(doc);
  doc.end();
}

export function historyPdf(res: Response, items: AnalysisDto[], filtersLabel: string) {
  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true, info: { Title: 'Histórico de análises', Author: 'SecureCheck' } });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="securecheck-historico.pdf"');
  doc.pipe(res);
  header(doc, 'Histórico de análises');
  const counts = { safe: 0, suspicious: 0, high_risk: 0 } as Record<Verdict, number>;
  items.forEach((i) => counts[i.verdict]++);
  doc.fillColor(INK).font('Helvetica').fontSize(10).text(`${items.length} análise(s) ${filtersLabel}. Seguro: ${counts.safe} • Suspeito: ${counts.suspicious} • Alto risco: ${counts.high_risk}`);
  doc.moveDown(0.8);
  for (const a of items) {
    if (doc.y > 740) doc.addPage();
    const y = doc.y;
    doc.roundedRect(50, y, 6, 30, 2).fill(VERDICT_COLOR[a.verdict]);
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text(`${VERDICT_LABEL[a.verdict]} (${a.riskScore}%) • ${TYPE_LABEL[a.contentType]} • ${fmtDate(a.createdAt)}`, 64, y);
    doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(pdfText(`${a.title} — ${a.summary}`).slice(0, 260), 64, undefined, { width: 481 });
    doc.y = Math.max(doc.y, y + 32) + 6;
  }
  if (!items.length) doc.fillColor(MUTED).text('Nenhuma análise encontrada com esses filtros.');
  footer(doc);
  doc.end();
}
