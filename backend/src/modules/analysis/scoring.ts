import type { Verdict } from './types.js';

export const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(Number.isFinite(n) ? n : 0)));

const BANDS = { SEGURO: [0, 29], SUSPEITO: [30, 64], ALTO_RISCO: [65, 100] } as const;

export function verdictFor(score: number): Verdict {
  if (score >= 65) return 'high_risk';
  if (score >= 30) return 'suspicious';
  return 'safe';
}

export interface ScoreInput {
  /** Pontuação das heurísticas locais (0–100). */
  local: number;
  /** Quantos sinais de alerta locais existem. */
  localFlags: number;
  ai?: { classificacao: keyof typeof BANDS; risco_estimado: number; tentativa_manipulacao_ia: boolean };
  /** Conteúdo tentou manipular a IA (detectado localmente). */
  injection?: boolean;
  /** Piso obrigatório (ex.: link listado em serviço de reputação). */
  floor?: number;
}

/**
 * Combina a opinião da IA com a inspeção técnica local.
 * Regras de segurança que a IA NÃO consegue contornar:
 * - sinais técnicos fortes (local ≥ 60) mantêm pelo menos "suspeito";
 * - tentativa de manipular a IA mantém pelo menos "suspeito";
 * - presença em lista de reputação impõe "alto risco".
 */
export function combineScore(i: ScoreInput): { score: number; verdict: Verdict } {
  let score: number;
  if (i.ai) {
    const [lo, hi] = BANDS[i.ai.classificacao];
    const aiScore = clamp(i.ai.risco_estimado, lo, hi);
    score = Math.round(aiScore * 0.75 + clamp(i.local) * 0.25);
    // a média não pode tirar o resultado da faixa que a própria IA escolheu para cima…
    if (i.ai.classificacao === 'ALTO_RISCO') score = Math.max(score, 65);
    if (i.ai.classificacao === 'SUSPEITO') score = Math.max(score, 30);
    // …e a IA não pode "limpar" sinais técnicos graves
    if (i.ai.tentativa_manipulacao_ia) score = Math.max(score, 45);
  } else {
    score = clamp(i.local);
    // sem IA não há leitura semântica: um sinal com peso real (ou vários sinais) já pede atenção;
    // um único indício fraco (ex.: só a palavra “mãe”) não basta para chamar de suspeito
    if (i.local >= 8 || i.localFlags >= 2) score = Math.max(score, 30);
  }
  if (i.local >= 60) score = Math.max(score, 45);
  if (i.injection) score = Math.max(score, 45);
  if (i.floor) score = Math.max(score, i.floor);
  score = clamp(score);
  return { score, verdict: verdictFor(score) };
}
