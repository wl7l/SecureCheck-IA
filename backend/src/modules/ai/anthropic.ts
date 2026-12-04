/**
 * Provedor Claude (Anthropic) usando o SDK oficial.
 * - Saída estruturada validada por Zod (client.beta.messages.parse + betaZodOutputFormat).
 * - Fallback do lado do servidor quando o modelo recusa (fallbacks: "default").
 * - Chat com streaming.
 */
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { AiError, type AiProvider, type ChatRequest, type Part, type StructuredRequest } from './types.js';

/** Modelos que aceitam o parâmetro de fallback do servidor. */
const FALLBACK_MODELS = new Set(['claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5', 'claude-fable-5-1', 'claude-fable-5-2']);
const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

function toContent(parts: Part[]): Anthropic.Beta.BetaContentBlockParam[] {
  return parts.map((p): Anthropic.Beta.BetaContentBlockParam => {
    if (p.type === 'text') return { type: 'text', text: p.text };
    if (p.type === 'pdf') return { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: p.data } };
    return { type: 'image', source: { type: 'base64', media_type: p.mime, data: p.data } };
  });
}

function friendly(e: unknown): AiError {
  if (e instanceof AiError) return e;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return new AiError('A chave da Anthropic é inválida ou sem permissão. Confira ANTHROPIC_API_KEY.', 503);
  if (e instanceof Anthropic.RateLimitError) return new AiError('Limite de uso da IA atingido. Tente novamente em alguns minutos.', 429);
  if (e instanceof Anthropic.BadRequestError) return new AiError('A IA não aceitou este conteúdo (formato ou tamanho).', 422);
  if (e instanceof Anthropic.APIConnectionError) return new AiError('Sem conexão com o serviço de IA. Tente novamente.');
  if (e instanceof Anthropic.APIError) return new AiError('O serviço de IA está instável agora. Tente novamente em instantes.');
  return new AiError('Falha inesperada ao consultar a IA.');
}

export function createAnthropicProvider(apiKey: string, model: string): AiProvider {
  const client = new Anthropic({ apiKey, timeout: 120_000, maxRetries: 2 });
  const fallback = FALLBACK_MODELS.has(model) ? { betas: [FALLBACK_BETA], fallbacks: 'default' as const } : {};

  return {
    id: 'anthropic',
    label: `Claude (${model})`,

    async structured<T>(req: StructuredRequest<T>): Promise<T> {
      try {
        const res = await client.beta.messages.parse({
          model,
          max_tokens: req.maxTokens ?? 16000,
          system: req.system,
          messages: [{ role: 'user', content: toContent(req.parts) }],
          output_config: { format: betaZodOutputFormat(req.schema), effort: req.effort ?? 'medium' },
          ...fallback,
        });
        if (res.stop_reason === 'refusal') throw new AiError('A IA se recusou a processar este conteúdo.', 422);
        if (res.stop_reason === 'max_tokens') throw new AiError('A resposta da IA ficou incompleta. Tente novamente.');
        if (res.parsed_output == null) throw new AiError('A IA respondeu em um formato inesperado.');
        return res.parsed_output as T;
      } catch (e) {
        throw friendly(e);
      }
    },

    async chat(req: ChatRequest): Promise<string> {
      try {
        const stream = client.beta.messages.stream(
          {
            model,
            max_tokens: 8000,
            system: req.system,
            messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
            output_config: { effort: 'low' },
            ...fallback,
          },
          { signal: req.signal },
        );
        stream.on('text', (t) => req.onText(t));
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal') throw new AiError('A IA não pode responder a esta pergunta.', 422);
        return final.content.map((b) => (b.type === 'text' ? b.text : '')).join('');
      } catch (e) {
        throw friendly(e);
      }
    },
  };
}
