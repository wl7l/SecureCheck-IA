/**
 * Quiz inteligente: a IA gera perguntas a partir dos materiais da Biblioteca; sem IA, usa o banco
 * de questões do protótipo. Gabarito e explicações ficam SÓ no servidor até a pessoa responder.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { z } from 'zod';
import { getAi } from '../ai/index.js';
import { CONTENT_PATH, library } from '../library/content.js';

export const QUIZ_CATEGORIES = [
  { id: 'geral', name: 'Geral' },
  { id: 'armadilhas', name: 'Armadilhas digitais' },
  { id: 'vida-online', name: 'Vida online' },
  { id: 'familia', name: 'Família e seus dados' },
  { id: 'chaves', name: 'Chaves de segurança' },
  { id: 'compras', name: 'Compras online' },
] as const;
export type QuizCategory = (typeof QUIZ_CATEGORIES)[number]['id'];
export type QuizDifficulty = 'facil' | 'medio' | 'dificil';

export interface StoredQuestion {
  id: string;
  stem: string;
  options: string[];
  correct: number;
  explanation: string;
  topic: string;
  lessonId: string | null;
}

interface BankQ {
  category: string;
  stem: string;
  options: string[];
  correct: number;
  explanation: string;
  topic: string;
}
const bank = JSON.parse(readFileSync(path.join(CONTENT_PATH, 'quiz-bank.json'), 'utf8')) as { tips: string[]; questions: BankQ[] };
export const TIPS = bank.tips;

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Embaralha as alternativas mantendo o índice da correta. */
function shuffleOptions(q: Omit<StoredQuestion, 'id'>): StoredQuestion {
  const idx = shuffle([...q.options.keys()]);
  return { ...q, id: crypto.randomUUID(), options: idx.map((i) => q.options[i]), correct: idx.indexOf(q.correct) };
}

const LESSON_FOR_CATEGORY: Record<string, string[]> = {
  geral: library.lessons.map((l) => l.id),
  armadilhas: library.lessons.filter((l) => l.category === 'armadilhas').map((l) => l.id),
  'vida-online': library.lessons.filter((l) => ['vida-online', 'informacoes'].includes(l.category)).map((l) => l.id),
  familia: library.lessons.filter((l) => ['familia', 'informacoes'].includes(l.category)).map((l) => l.id),
  chaves: library.lessons.filter((l) => l.category === 'chaves').map((l) => l.id),
  compras: library.lessons.filter((l) => l.category === 'compras').map((l) => l.id),
};
export const lessonsForCategory = (c: string) => LESSON_FOR_CATEGORY[c] ?? [];

export function bankQuestions(category: QuizCategory, n: number): StoredQuestion[] {
  const pool = category === 'geral' ? bank.questions : bank.questions.filter((q) => q.category === (category === 'familia' ? 'vida-online' : category));
  const lessons = lessonsForCategory(category);
  // categorias com poucas questões no banco são completadas com questões gerais
  const extra = pool.length < n ? shuffle(bank.questions.filter((q) => !pool.includes(q))) : [];
  return [...shuffle([...pool]), ...extra]
    .slice(0, n)
    .map((q) => shuffleOptions({ stem: q.stem, options: q.options, correct: q.correct, explanation: q.explanation, topic: q.topic, lessonId: lessons[0] ?? null }));
}

const aiQuizSchema = z.object({
  perguntas: z.array(
    z.object({
      enunciado: z.string(),
      alternativas: z.array(z.string()).describe('exatamente 5 alternativas'),
      indice_correta: z.number().int().describe('0 a 4'),
      explicacao: z.string().describe('por que a correta é a certa e por que as outras não servem'),
      assunto: z.string(),
      licao_relacionada: z.string().describe('id da lição de base'),
    }),
  ),
});

const DIFF_RULES: Record<QuizDifficulty, string> = {
  facil: 'FÁCIL: cenários curtos do cotidiano, linguagem simples, sem siglas. Alternativas erradas claramente distintas, mas ainda plausíveis para quem não estudou.',
  medio: 'MÉDIO: cenários realistas com alguns detalhes; termos técnicos comuns (phishing, 2FA, HTTPS) explicados pelo contexto. Distratores plausíveis.',
  dificil: 'DIFÍCIL: cenários com sinais sutis (domínios parecidos, cabeçalhos, permissões, certificados, engenharia social elaborada). Distratores muito plausíveis que exigem atenção a detalhes.',
};

function validQuestion(q: z.infer<typeof aiQuizSchema>['perguntas'][number]): boolean {
  const opts = q.alternativas.map((o) => o.trim());
  return (
    q.enunciado.trim().length >= 20 &&
    opts.length === 5 &&
    opts.every((o) => o.length > 0 && o.length <= 160) &&
    new Set(opts.map((o) => o.toLowerCase())).size === 5 &&
    Number.isInteger(q.indice_correta) &&
    q.indice_correta >= 0 &&
    q.indice_correta <= 4 &&
    q.explicacao.trim().length >= 20
  );
}

async function aiBatch(category: QuizCategory, difficulty: QuizDifficulty, n: number, lessonIds: string[], avoid: string[]) {
  const ai = getAi()!;
  const material = lessonIds
    .map((id) => library.lessons.find((l) => l.id === id)!)
    .map((l) => `### Lição "${l.title}" (id: ${l.id})\n${l.plain.slice(0, 6000)}`)
    .join('\n\n');
  const catName = QUIZ_CATEGORIES.find((c) => c.id === category)!.name;
  const system = `Você cria questões de múltipla escolha para o quiz educativo do SecureCheck, plataforma brasileira de segurança digital.
Regras obrigatórias:
- Cada questão é um cenário realista do dia a dia no Brasil seguido de uma pergunta clara.
- Exatamente 5 alternativas, todas plausíveis, diferentes entre si e com tamanho parecido; APENAS UMA correta e inequívoca (nenhuma alternativa errada pode ser defensável como correta).
- Não use "todas as anteriores", "nenhuma das anteriores" nem pegadinhas de português.
- Base as questões no MATERIAL fornecido (lições da plataforma). Não invente leis, números, estatísticas ou nomes de serviços que não estejam no material ou que não sejam de conhecimento geral consolidado.
- "explicacao": 2 a 4 frases, didáticas, explicando a resposta certa e o erro mais comum.
- "licao_relacionada": o id da lição do material que embasa a questão.
- ${DIFF_RULES[difficulty]}
- Português do Brasil.`;
  const user = `Categoria: ${catName}.\nCrie ${n} questões NOVAS e variadas (assuntos diferentes entre si).\nSemente de variedade: ${crypto.randomInt(1e9)}.\n${
    avoid.length ? `Não repita estas questões já criadas:\n${avoid.map((s) => `- ${s.slice(0, 120)}`).join('\n')}\n` : ''
  }\nMATERIAL:\n${material}`;
  const out = await ai.structured({ system, parts: [{ type: 'text', text: user }], schema: aiQuizSchema, maxTokens: 16000, effort: 'low' });
  return out.perguntas.filter(validQuestion).map((q) =>
    shuffleOptions({
      stem: q.enunciado.trim(),
      options: q.alternativas.map((o) => o.trim()),
      correct: q.indice_correta,
      explanation: q.explicacao.trim(),
      topic: q.assunto.trim().slice(0, 60),
      lessonId: lessonIds.includes(q.licao_relacionada) ? q.licao_relacionada : (lessonIds[0] ?? null),
    }),
  );
}

export async function generateQuiz(category: QuizCategory, difficulty: QuizDifficulty, n: number) {
  const ai = getAi();
  let note: string | undefined;
  if (ai) {
    try {
      const lessons = shuffle([...lessonsForCategory(category)]);
      // lotes de até 5 questões em paralelo, cada um com um recorte do material
      const batches: Promise<StoredQuestion[]>[] = [];
      for (let s = 0, b = 0; s < n; s += 5, b++) {
        const slice = lessons.length <= 3 ? lessons : lessons.slice((b * 3) % lessons.length, ((b * 3) % lessons.length) + 3);
        batches.push(aiBatch(category, difficulty, Math.min(5, n - s), slice.length ? slice : lessons, []));
      }
      const settled = await Promise.allSettled(batches);
      const seen = new Set<string>();
      const qs = settled
        .flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
        .filter((q) => {
          const k = q.stem.toLowerCase().slice(0, 80);
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        });
      if (qs.length >= n) return { questions: qs.slice(0, n), source: ai.label };
      if (qs.length >= Math.ceil(n / 2)) {
        return { questions: [...qs, ...bankQuestions(category, n - qs.length)], source: `${ai.label} + banco local`, note: 'Algumas questões vieram do banco do SecureCheck.' };
      }
      const failed = settled.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      note = `A IA não gerou questões suficientes${failed ? ` (${(failed.reason as Error).message})` : ''}. Usando o banco de questões.`;
    } catch (e) {
      note = `A IA não está disponível agora (${(e as Error).message}). Usando o banco de questões.`;
    }
  } else note = 'Nenhuma IA configurada no servidor: usando o banco de questões do SecureCheck.';
  return { questions: bankQuestions(category, n), source: 'Banco de questões do SecureCheck', note };
}

export function performance(pct: number) {
  if (pct >= 90) return { level: 'excelente', label: 'Excelente! Você está muito bem protegido.' };
  if (pct >= 70) return { level: 'bom', label: 'Bom! Alguns pontos merecem revisão.' };
  if (pct >= 50) return { level: 'regular', label: 'Regular: vale reforçar os estudos.' };
  return { level: 'atencao', label: 'Precisa de atenção: revise os materiais recomendados.' };
}
