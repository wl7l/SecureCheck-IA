/**
 * Provedor Gemini (Google) via API REST — mesma integração do protótipo original
 * (lista de modelos de reserva, desligamento automático do "thinking" quando o modelo recusa),
 * agora rodando no servidor: a chave nunca chega ao navegador.
 */
import { z } from 'zod';
import { AiError, type AiProvider, type ChatRequest, type Part, type StructuredRequest } from './types.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

type GPart = { text: string } | { inline_data: { mime_type: string; data: string } };

const toParts = (parts: Part[]): GPart[] =>
  parts.map((p) =>
    p.type === 'text' ? { text: p.text } : { inline_data: { mime_type: p.type === 'pdf' ? 'application/pdf' : p.mime, data: p.data } },
  );

function errorFor(status: number, body: string): AiError {
  let msg = '';
  try {
    msg = JSON.parse(body).error?.message ?? '';
  } catch {
    /* sem detalhes */
  }
  if (status === 400 && /api key/i.test(msg)) return new AiError('A chave do Gemini é inválida. Confira GEMINI_API_KEY.', 503);
  if (status === 401 || status === 403) return new AiError('A chave do Gemini não tem permissão. Confira GEMINI_API_KEY.', 503);
  if (status === 429) return new AiError('Limite de uso da IA atingido. Tente novamente em alguns minutos.', 429);
  if (status >= 500) return new AiError('O serviço do Gemini está instável agora. Tente novamente.');
  return new AiError('A IA não aceitou este conteúdo.', 422);
}

/** Erros que justificam tentar o próximo modelo (sobrecarga, instabilidade, demora). */
class Retryable extends Error {
  constructor(readonly cause: AiError) {
    super(cause.message);
  }
}

async function timedFetch(url: string, init: RequestInit, ms: number, signal?: AbortSignal) {
  const signals = [AbortSignal.timeout(ms), ...(signal ? [signal] : [])];
  try {
    return await fetch(url, { ...init, signal: AbortSignal.any(signals) });
  } catch (e) {
    if (signal?.aborted) throw e;
    const timeout = (e as Error).name === 'TimeoutError';
    throw new Retryable(new AiError(timeout ? 'A IA demorou demais para responder. Tente novamente.' : 'Sem conexão com o serviço de IA.'));
  }
}

/** Prazo por modelo nas análises e no quiz; no chat a resposta chega aos poucos, então o prazo é maior. */
const STRUCTURED_TIMEOUT_MS = 45_000;
const CHAT_TIMEOUT_MS = 120_000;

export function createGeminiProvider(apiKey: string, preferred: string): AiProvider {
  // modelos de reserva: o "lite" é bem mais rápido e costuma estar disponível quando o principal está sobrecarregado
  const models = [...new Set([preferred, 'gemini-flash-latest', 'gemini-flash-lite-latest'])];
  let working: string | null = null;
  let fallbackSince = 0;
  const noThinking = new Set<string>();
  const headers = { 'content-type': 'application/json', 'x-goog-api-key': apiKey };

  /**
   * Tenta os modelos em ordem até um responder (o primeiro que funcionar é lembrado).
   * Modelo inexistente (404), sobrecarregado (429/5xx) ou lento demais → passa para o próximo.
   */
  async function call(path: 'generateContent' | 'streamGenerateContent?alt=sse', build: (thinking: boolean) => object, ms: number, signal?: AbortSignal) {
    let last: AiError | null = null;
    // usando um modelo de reserva há mais de 10 min? volta a tentar o principal
    if (working && working !== models[0] && Date.now() - fallbackSince > 10 * 60_000) working = null;
    for (const model of working ? [working, ...models.filter((m) => m !== working)] : models) {
      try {
        const thinking = !noThinking.has(model);
        let r = await timedFetch(`${BASE}/${model}:${path}`, { method: 'POST', headers, body: JSON.stringify(build(thinking)) }, ms, signal);
        if (r.status === 400 && thinking) {
          const txt = await r.clone().text();
          if (/thinking/i.test(txt)) {
            noThinking.add(model);
            r = await timedFetch(`${BASE}/${model}:${path}`, { method: 'POST', headers, body: JSON.stringify(build(false)) }, ms, signal);
          }
        }
        if (r.status === 404) {
          last = new AiError(`Modelo ${model} indisponível.`);
          continue;
        }
        if (r.status === 429 || r.status >= 500) {
          last = errorFor(r.status, await r.text());
          if (working === model) working = null;
          continue;
        }
        if (!r.ok) throw errorFor(r.status, await r.text());
        if (model !== models[0] && working !== model) fallbackSince = Date.now();
        working = model;
        return r;
      } catch (e) {
        if (e instanceof Retryable) {
          last = e.cause;
          if (working === model) working = null;
          continue;
        }
        throw e;
      }
    }
    throw last ?? new AiError('Nenhum modelo do Gemini respondeu.');
  }

  const genConfig = (thinking: boolean, extra: object = {}) => ({
    ...extra,
    ...(thinking ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
  });

  return {
    id: 'gemini',
    label: `Gemini (${preferred})`,

    async structured<T>(req: StructuredRequest<T>): Promise<T> {
      const jsonSchema = z.toJSONSchema(req.schema, { target: 'draft-2020-12' });
      const r = await call('generateContent', (thinking) => ({
        system_instruction: { parts: [{ text: req.system }] },
        contents: [{ role: 'user', parts: toParts(req.parts) }],
        generationConfig: genConfig(thinking, { responseMimeType: 'application/json', responseJsonSchema: jsonSchema, maxOutputTokens: req.maxTokens ?? 16000 }),
      }), STRUCTURED_TIMEOUT_MS);
      const j = (await r.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[]; promptFeedback?: { blockReason?: string } };
      const cand = j.candidates?.[0];
      if (!cand) throw new AiError(j.promptFeedback?.blockReason ? 'A IA se recusou a processar este conteúdo.' : 'A IA não respondeu.', 422);
      const text = (cand.content?.parts ?? []).filter((p) => !p.thought && p.text).map((p) => p.text).join('');
      if (!text) throw new AiError(cand.finishReason === 'MAX_TOKENS' ? 'A resposta da IA ficou incompleta.' : 'A IA respondeu vazio.');
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new AiError('A IA respondeu em um formato inesperado.');
      }
      const parsed = req.schema.safeParse(raw);
      if (!parsed.success) throw new AiError('A IA respondeu em um formato inesperado.');
      return parsed.data;
    },

    async chat(req: ChatRequest): Promise<string> {
      const r = await call(
        'streamGenerateContent?alt=sse',
        (thinking) => ({
          system_instruction: { parts: [{ text: req.system }] },
          contents: req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: genConfig(thinking, { maxOutputTokens: 8000 }),
        }),
        CHAT_TIMEOUT_MS,
        req.signal,
      );
      const reader = r.body!.pipeThrough(new TextDecoderStream()).getReader();
      let buf = '';
      let full = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let nl: number;
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim();
          buf = buf.slice(nl + 1);
          if (!line.startsWith('data:')) continue;
          try {
            const ev = JSON.parse(line.slice(5)) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
            for (const p of ev.candidates?.[0]?.content?.parts ?? []) {
              if (p.text && !p.thought) {
                full += p.text;
                req.onText(p.text);
              }
            }
          } catch {
            /* linha parcial */
          }
        }
      }
      return full;
    },
  };
}
