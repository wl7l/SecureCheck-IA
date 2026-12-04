/**
 * Extração de texto de arquivos, sempre em memória e com tempo máximo.
 * - PDF: pdf-parse (só leitura de texto, sem executar JavaScript do PDF)
 * - DOCX: mammoth (texto puro)
 * - Imagens: OCR com Tesseract (português + inglês)
 */
import os from 'node:os';
import path from 'node:path';
import { env } from '../../config/env.js';

export interface Extraction {
  text: string;
  method: 'pdf' | 'docx' | 'ocr' | 'texto' | 'nenhum';
  note?: string;
}

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${what}: tempo esgotado`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

export async function extractPdf(buf: Buffer): Promise<Extraction> {
  const { PDFParse } = await import('pdf-parse');
  const parser = new PDFParse({ data: new Uint8Array(buf) });
  try {
    const res = await withTimeout(parser.getText(), 20_000, 'Leitura do PDF');
    const text = res.text.replace(/\n{3,}/g, '\n\n').trim();
    return { text, method: 'pdf', note: text ? undefined : 'O PDF não tem texto selecionável (pode ser imagem escaneada).' };
  } finally {
    await parser.destroy().catch(() => {});
  }
}

export async function extractDocx(buf: Buffer): Promise<Extraction> {
  const mammoth = await import('mammoth');
  const res = await withTimeout(mammoth.extractRawText({ buffer: buf }), 15_000, 'Leitura do DOCX');
  return { text: res.value.trim(), method: 'docx' };
}

// ---------------- OCR (um worker reaproveitado, criado sob demanda)
type TWorker = { recognize: (img: Buffer) => Promise<{ data: { text: string; confidence: number } }>; terminate: () => Promise<unknown> };
let workerPromise: Promise<TWorker> | null = null;
let queue: Promise<unknown> = Promise.resolve();

async function getWorker(): Promise<TWorker> {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      // dados de idioma baixados uma vez e guardados fora da pasta do projeto
      const cachePath = env.OCR_CACHE_DIR || path.join(os.tmpdir(), 'securecheck-ocr');
      return (await createWorker(['por', 'eng'], 1, { cachePath })) as unknown as TWorker;
    })().catch((e) => {
      workerPromise = null;
      throw e;
    });
  }
  return workerPromise;
}

export const ocrEnabled = () => env.OCR_ENABLED && env.NODE_ENV !== 'test';

/** OCR em fila (um por vez) para não sobrecarregar o servidor. */
export async function ocrImage(buf: Buffer): Promise<Extraction> {
  if (!ocrEnabled()) return { text: '', method: 'nenhum', note: 'OCR desativado neste servidor.' };
  const job = queue.then(async () => {
    const w = await withTimeout(getWorker(), 60_000, 'Preparação do OCR');
    const res = await withTimeout(w.recognize(buf), 45_000, 'OCR');
    return res.data;
  });
  queue = job.catch(() => {});
  try {
    const data = await job;
    const text = data.text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return { text, method: 'ocr', note: text ? `Texto reconhecido por OCR (confiança média ${Math.round(data.confidence)}%).` : 'Nenhum texto legível foi reconhecido na imagem.' };
  } catch (e) {
    return { text: '', method: 'nenhum', note: `Não foi possível reconhecer o texto da imagem (${(e as Error).message}).` };
  }
}

export async function shutdownOcr() {
  if (workerPromise) await (await workerPromise).terminate().catch(() => {});
}
