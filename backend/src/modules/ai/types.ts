import type { z } from 'zod';
import { AppError } from '../../lib/errors.js';

/** Pedaço de conteúdo enviado ao modelo. */
export type Part =
  | { type: 'text'; text: string }
  | { type: 'image'; mime: 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp'; data: string }
  | { type: 'pdf'; data: string };

export interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
}

export interface StructuredRequest<T> {
  system: string;
  parts: Part[];
  schema: z.ZodType<T>;
  maxTokens?: number;
  /** Esforço de raciocínio (só para provedores que suportam). */
  effort?: 'low' | 'medium' | 'high';
}

export interface ChatRequest {
  system: string;
  messages: ChatMsg[];
  onText: (delta: string) => void;
  signal?: AbortSignal;
}

export interface AiProvider {
  id: 'anthropic' | 'gemini';
  /** Nome exibido ao usuário, ex.: "Claude (claude-opus-5-5)". */
  label: string;
  structured<T>(req: StructuredRequest<T>): Promise<T>;
  chat(req: ChatRequest): Promise<string>;
}

/** Falha ao falar com a IA — mensagem segura para mostrar ao usuário. */
export class AiError extends AppError {
  constructor(message: string, status = 502) {
    super(status, message, 'IA_INDISPONIVEL');
  }
}
