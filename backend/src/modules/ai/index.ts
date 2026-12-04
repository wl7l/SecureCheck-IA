import { env } from '../../config/env.js';
import { createAnthropicProvider } from './anthropic.js';
import { createGeminiProvider } from './gemini.js';
import type { AiProvider } from './types.js';

let provider: AiProvider | null | undefined;

/**
 * Escolhe o provedor de IA a partir das variáveis de ambiente:
 * AI_PROVIDER=anthropic|gemini força um; "auto" usa o primeiro que tiver chave (Anthropic, depois Gemini).
 */
export function getAi(): AiProvider | null {
  if (provider !== undefined) return provider;
  const want = env.AI_PROVIDER;
  if (want === 'none') provider = null;
  else if ((want === 'anthropic' || want === 'auto') && env.ANTHROPIC_API_KEY) provider = createAnthropicProvider(env.ANTHROPIC_API_KEY, env.ANTHROPIC_MODEL);
  else if ((want === 'gemini' || want === 'auto') && env.GEMINI_API_KEY) provider = createGeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  else provider = null;
  return provider;
}

/** Só para testes: injeta um provedor falso. */
export function setAiForTests(p: AiProvider | null) {
  provider = p;
}

export * from './types.js';
