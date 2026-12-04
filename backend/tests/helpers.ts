import request from 'supertest';
import type { Express } from 'express';
import type { AiProvider, StructuredRequest } from '../src/modules/ai/types.js';

export const H = { 'X-Requested-With': 'SecureCheck' };

/** Novo visitante anônimo: um agente supertest que guarda o cookie criado na primeira ação. */
export function newVisitor(app: Express) {
  return { agent: request.agent(app) };
}

export interface FakeAiOptions {
  classificacao?: 'SEGURO' | 'SUSPEITO' | 'ALTO_RISCO';
  risco?: number;
  manipulacao?: boolean;
  fail?: boolean;
}

/**
 * Provedor de IA falso, usado APENAS nos testes automatizados (as chamadas reais exigem chave).
 * Registra os pedidos para conferirmos o que foi enviado ao modelo.
 */
export function fakeAi(opts: FakeAiOptions = {}) {
  const calls: StructuredRequest<unknown>[] = [];
  const provider: AiProvider = {
    id: 'anthropic',
    label: 'IA de teste',
    async structured<T>(req: StructuredRequest<T>): Promise<T> {
      calls.push(req as StructuredRequest<unknown>);
      if (opts.fail) throw new Error('falha simulada');
      if (req.system.includes('múltipla escolha')) {
        const m = req.parts.map((p) => (p.type === 'text' ? p.text : '')).join('').match(/Crie (\d+) questões/);
        const count = Number(m?.[1] ?? 5);
        const lessonId = req.parts.map((p) => (p.type === 'text' ? p.text : '')).join('').match(/\(id: ([a-z0-9-]+)\)/)?.[1] ?? 'x';
        return req.schema.parse({
          perguntas: Array.from({ length: count }, (_, i) => ({
            enunciado: `Cenário de teste número ${i} ${Math.random()}: alguém pede um código recebido por SMS. O que fazer?`,
            alternativas: ['Não informar o código', 'Enviar o código', 'Postar o código', 'Ligar para o golpista', 'Responder com o CPF'],
            indice_correta: 0,
            explicacao: 'O código é a chave da sua conta; quem pede quer roubá-la.',
            assunto: 'códigos',
            licao_relacionada: lessonId,
          })),
        });
      }
      return req.schema.parse({
        classificacao: opts.classificacao ?? 'ALTO_RISCO',
        risco_estimado: opts.risco ?? 88,
        resumo: 'Mensagem com fortes sinais de golpe.',
        explicacao: 'A mensagem pede um código e usa urgência, padrão típico de clonagem de WhatsApp.',
        elementos_suspeitos: ['Pedido de código', 'Urgência'],
        consequencias: ['Perda da conta'],
        como_agir: ['Não envie o código'],
        recomendacoes: ['Ative a verificação em duas etapas'],
        evidencias: [{ trecho: 'me passa o código', motivo: 'pedido de código de verificação' }],
        tipos_de_ameaca: ['roubo_de_codigo_ou_senha'],
        limitacoes: [],
        tentativa_manipulacao_ia: opts.manipulacao ?? false,
      });
    },
    async chat(req) {
      const parts = ['Olá! ', 'Nunca compartilhe ', 'códigos. [[licao:golpes-whatsapp-pix]]'];
      for (const p of parts) req.onText(p);
      return parts.join('');
    },
  };
  return { provider, calls };
}
