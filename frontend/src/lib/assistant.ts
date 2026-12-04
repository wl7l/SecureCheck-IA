import type { Analysis } from './types';
import { VERDICT } from './utils';

/** Estado de navegação para abrir o assistente já com o contexto de uma análise. */
export function askAssistantState(a: Analysis) {
  return {
    prefill: `Analisei um conteúdo no SecureCheck e o resultado foi "${VERDICT[a.result.verdict].label}" (risco estimado ${a.riskScore}%). Resumo: ${a.result.summary}\n\nMinha dúvida: `,
  };
}
