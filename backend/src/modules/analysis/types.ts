import { z } from 'zod';

export type Verdict = 'safe' | 'suspicious' | 'high_risk';
export type ContentType = 'text' | 'file' | 'image' | 'link';

export interface Evidence {
  source: 'ia' | 'inspecao' | 'reputacao' | 'rede';
  detail: string;
}

/** Resultado completo de uma análise (o que vai para o banco e para a tela). */
export interface AnalysisResult {
  verdict: Verdict;
  riskScore: number;
  summary: string;
  explanation: string;
  suspiciousElements: string[];
  consequences: string[];
  actions: string[];
  recommendations: string[];
  evidence: Evidence[];
  threatTypes: string[];
  limitations: string[];
  engine: string;
  aiUsed: boolean;
  aiError?: string;
  extraction?: { method: string; chars: number; note?: string };
  technical: { realType: string; facts: string[]; flags: string[]; goodSigns: string[]; localScore: number };
  link?: unknown;
}

export const THREAT_TYPES = [
  'phishing',
  'golpe_financeiro',
  'falsa_promocao',
  'engenharia_social',
  'roubo_de_dados',
  'link_perigoso',
  'falsa_cobranca',
  'falsa_notificacao',
  'urgencia_suspeita',
  'roubo_de_codigo_ou_senha',
  'malware',
  'perfil_falso',
  'nenhuma',
] as const;

/** Esquema que a IA é obrigada a seguir (structured outputs). Limites numéricos são aplicados depois. */
export const aiAnalysisSchema = z.object({
  classificacao: z.enum(['SEGURO', 'SUSPEITO', 'ALTO_RISCO']),
  risco_estimado: z.number().describe('0 a 100: estimativa do nível de risco (não é probabilidade estatística)'),
  resumo: z.string().describe('1 ou 2 frases simples com a conclusão'),
  explicacao: z.string().describe('explicação detalhada em linguagem simples, 60 a 160 palavras'),
  elementos_suspeitos: z.array(z.string()).describe('até 8 elementos suspeitos concretos encontrados'),
  consequencias: z.array(z.string()).describe('até 4 possíveis consequências se a pessoa seguir o conteúdo'),
  como_agir: z.array(z.string()).describe('até 5 passos práticos do que fazer agora'),
  recomendacoes: z.array(z.string()).describe('até 4 recomendações de segurança gerais'),
  evidencias: z.array(z.object({ trecho: z.string(), motivo: z.string() })).describe('até 6 trechos/observações que fundamentam a conclusão'),
  tipos_de_ameaca: z.array(z.enum(THREAT_TYPES)),
  limitacoes: z.array(z.string()).describe('o que não foi possível verificar'),
  tentativa_manipulacao_ia: z.boolean(),
});
export type AiAnalysis = z.infer<typeof aiAnalysisSchema>;

export const VERDICT_LABEL: Record<Verdict, string> = { safe: 'Seguro', suspicious: 'Suspeito', high_risk: 'Alto risco' };
export const TYPE_LABEL: Record<ContentType, string> = { text: 'Texto', file: 'Arquivo', image: 'Imagem', link: 'Link' };
