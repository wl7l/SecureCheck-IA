import { useState } from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BookOpen, Brain, CheckCircle2, History, Play, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, EmptyState, Field, Progress, Select, Spinner } from '@/components/ui/primitives';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { api, ApiError } from '@/lib/api';
import { DIFFICULTY, cn, fmtDateTime } from '@/lib/utils';
import { usePrefs } from '@/context/PreferencesContext';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

interface Question {
  id: string;
  stem: string;
  options: string[];
  topic?: string;
}
interface Started {
  id: string;
  category: string;
  difficulty: string;
  source: string;
  note?: string;
  questions: Question[];
}
interface AnswerRes {
  index: number;
  choice: number;
  correctIndex: number;
  correct: boolean;
  explanation: string;
}
interface Result {
  id: string;
  category: string;
  difficulty: string;
  source: string;
  correct: number;
  wrong: number;
  total: number;
  percentage: number;
  performance: { level: 'excelente' | 'bom' | 'regular' | 'atencao'; label: string };
  review: { index: number; stem: string; options: string[]; chosen: number | null; correctIndex: number; explanation: string; topic?: string }[];
  recommendations: { id: string; title: string }[];
}
interface HistoryRes {
  attempts: { id: string; category: string; difficulty: string; source: string; total: number; correct: number; percentage: number; finishedAt: string }[];
  byCategory: { category: string; attempts: number; average: number; best: number }[];
}

function Setup({ onStart }: { onStart: (s: Started) => void }) {
  const cats = useApi<{ categories: { id: string; name: string }[] }>('/quiz/categories');
  const [category, setCategory] = useState('geral');
  const [difficulty, setDifficulty] = useState('medio');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      onStart(await api<Started>('/quiz', { body: { category, difficulty, count } }));
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'Não foi possível iniciar o quiz.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monte seu quiz</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Categoria">
            {(p) => (
              <Select {...p} value={category} onChange={(e) => setCategory(e.target.value)}>
                {(cats.data?.categories ?? [{ id: 'geral', name: 'Geral' }]).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Dificuldade">
            {(p) => (
              <Select {...p} value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="facil">Fácil</option>
                <option value="medio">Médio</option>
                <option value="dificil">Difícil</option>
              </Select>
            )}
          </Field>
          <Field label="Quantidade de perguntas">
            {(p) => (
              <Select {...p} value={count} onChange={(e) => setCount(Number(e.target.value))}>
                <option value={5}>5 perguntas</option>
                <option value={10}>10 perguntas</option>
                <option value={15}>15 perguntas</option>
              </Select>
            )}
          </Field>
        </div>
        <p className="text-sm text-muted">Cada pergunta tem 5 alternativas e só uma correta. Você vê a explicação logo após responder. Com IA configurada, as perguntas são geradas na hora.</p>
        {error && <ErrorBox error={error} />}
        <Button size="lg" className="self-start" onClick={start} loading={busy}>
          <Play className="size-5" aria-hidden /> {busy ? 'Preparando perguntas…' : 'Começar quiz'}
        </Button>
      </CardContent>
    </Card>
  );
}

function Play_({ quiz, onFinish }: { quiz: Started; onFinish: (r: Result) => void }) {
  const { prefs } = usePrefs();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerRes>>({});
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = quiz.questions[index];
  const ans = answers[index];
  const last = index === quiz.questions.length - 1;
  const score = Object.values(answers).filter((a) => a.correct).length;

  const confirm = async () => {
    if (choice == null) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<AnswerRes>(`/quiz/${quiz.id}/answer`, { body: { index, choice } });
      setAnswers((a) => ({ ...a, [index]: r }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    if (!last) {
      setIndex(index + 1);
      setChoice(null);
      return;
    }
    setBusy(true);
    try {
      onFinish(await api<Result>(`/quiz/${quiz.id}/finish`, { method: 'POST' }));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-semibold">
          Pergunta {index + 1} de {quiz.questions.length}
        </span>
        <span className="text-muted">
          Acertos: {score} • {DIFFICULTY[quiz.difficulty]} • {quiz.source}
        </span>
      </div>
      <Progress value={((index + (ans ? 1 : 0)) / quiz.questions.length) * 100} label="Progresso do quiz" />
      {quiz.note && index === 0 && <Alert tone="info">{quiz.note}</Alert>}

      <AnimatePresence mode="wait">
        <motion.div key={q.id} initial={prefs.reduceMotion ? false : { opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
          <Card className="p-5 sm:p-6">
            <fieldset>
              <legend className="mb-4 text-lg font-bold leading-snug">{q.stem}</legend>
              <div className="flex flex-col gap-2">
                {q.options.map((o, i) => {
                  const right = ans && i === ans.correctIndex;
                  const wrong = ans && i === ans.choice && !ans.correct;
                  return (
                    <label
                      key={i}
                      className={cn(
                        'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-[0.95rem] transition-colors',
                        !ans && choice === i && 'border-primary bg-primary-soft',
                        !ans && choice !== i && 'border-border hover:bg-surface-2',
                        right && 'border-safe bg-safe-soft',
                        wrong && 'border-danger bg-danger-soft',
                        ans && !right && !wrong && 'border-border opacity-70',
                        ans && 'cursor-default',
                      )}
                    >
                      <input type="radio" name={`q-${q.id}`} className="sr-only" checked={choice === i} disabled={Boolean(ans)} onChange={() => setChoice(i)} />
                      <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg border font-bold', choice === i && !ans ? 'border-primary bg-primary text-primary-fg' : 'border-border')} aria-hidden>
                        {LETTERS[i]}
                      </span>
                      <span className="flex-1">{o}</span>
                      {right && <CheckCircle2 className="size-5 text-safe" aria-label="Resposta correta" />}
                      {wrong && <XCircle className="size-5 text-danger" aria-label="Sua resposta (incorreta)" />}
                    </label>
                  );
                })}
              </div>
            </fieldset>
            {ans && (
              <div className={cn('mt-4 rounded-xl border p-4 text-sm', ans.correct ? 'border-safe/30 bg-safe-soft' : 'border-danger/30 bg-danger-soft')} role="status">
                <p className="mb-1 font-bold">{ans.correct ? '✅ Resposta correta!' : `❌ Resposta incorreta. A certa é a ${LETTERS[ans.correctIndex]}.`}</p>
                <p className="leading-relaxed">{ans.explanation}</p>
              </div>
            )}
            {error && <Alert tone="error" className="mt-3">{error}</Alert>}
            <div className="mt-5 flex justify-end">
              {!ans ? (
                <Button size="lg" disabled={choice == null} loading={busy} onClick={confirm}>
                  Confirmar resposta
                </Button>
              ) : (
                <Button size="lg" loading={busy} onClick={next} autoFocus>
                  {last ? 'Ver resultado' : 'Próxima pergunta'} <ArrowRight className="size-5" aria-hidden />
                </Button>
              )}
            </div>
          </Card>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function QuizResult({ r, onRestart }: { r: Result; onRestart?: () => void }) {
  const tone = { excelente: 'text-safe', bom: 'text-primary', regular: 'text-warn', atencao: 'text-danger' }[r.performance.level];
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 p-6 text-center">
        <Trophy className={cn('size-12', tone)} aria-hidden />
        <p className="text-5xl font-extrabold tabular-nums">{r.percentage}%</p>
        <p className={cn('text-lg font-bold', tone)}>{r.performance.label}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Badge tone="safe">
            <CheckCircle2 className="size-3.5" aria-hidden /> {r.correct} acerto(s)
          </Badge>
          <Badge tone="danger">
            <XCircle className="size-3.5" aria-hidden /> {r.wrong} erro(s)
          </Badge>
          <Badge>{r.total} perguntas</Badge>
          <Badge>{DIFFICULTY[r.difficulty]}</Badge>
        </div>
        {onRestart && (
          <Button onClick={onRestart} className="mt-2">
            <RotateCcw className="size-4" aria-hidden /> Fazer outro quiz
          </Button>
        )}
      </Card>

      {r.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="size-5 text-primary" aria-hidden /> Recomendado para você estudar
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {r.recommendations.map((l) => (
                <li key={l.id}>
                  <Link to={`/biblioteca/${l.id}`} className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-border px-3 hover:border-primary">
                    <span className="font-medium">{l.title}</span>
                    <ArrowRight className="size-4 text-primary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {r.review.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Revisão dos erros</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-4">
              {r.review.map((q) => (
                <li key={q.index} className="rounded-xl border border-border p-4 text-sm">
                  <p className="mb-2 font-semibold">
                    {q.index + 1}. {q.stem}
                  </p>
                  {q.chosen != null && (
                    <p className="text-danger">
                      Sua resposta: {LETTERS[q.chosen]}) {q.options[q.chosen]}
                    </p>
                  )}
                  {q.chosen == null && <p className="text-muted">Não respondida.</p>}
                  <p className="text-safe">
                    Correta: {LETTERS[q.correctIndex]}) {q.options[q.correctIndex]}
                  </p>
                  <p className="mt-2 leading-relaxed text-muted">{q.explanation}</p>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function HistoryTab() {
  const { data, error, loading, reload } = useApi<HistoryRes>('/quiz/history');
  const cats = useApi<{ categories: { id: string; name: string }[] }>('/quiz/categories');
  const [view, setView] = useState<Result | null>(null);
  const [viewErr, setViewErr] = useState<string | null>(null);
  const name = (id: string) => cats.data?.categories.find((c) => c.id === id)?.name ?? id;

  if (loading) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (view)
    return (
      <>
        <Button variant="ghost" className="mb-3" onClick={() => setView(null)}>
          ← Voltar ao histórico
        </Button>
        <QuizResult r={view} />
      </>
    );
  if (!data?.attempts.length)
    return (
      <EmptyState icon={<History className="size-7" />} title="Nenhum quiz concluído ainda">
        Seus resultados e sua evolução por categoria aparecem aqui.
      </EmptyState>
    );
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.byCategory.map((c) => (
          <Card key={c.category} className="p-4">
            <p className="font-semibold">{name(c.category)}</p>
            <p className="text-sm text-muted">
              {c.attempts} tentativa(s) • melhor {c.best}%
            </p>
            <Progress className="mt-2" value={c.average} label={`Média em ${name(c.category)}`} tone={c.average >= 70 ? 'safe' : c.average >= 50 ? 'warn' : 'danger'} />
            <p className="mt-1 text-xs text-muted">Média: {c.average}%</p>
          </Card>
        ))}
      </div>
      {viewErr && <Alert tone="error">{viewErr}</Alert>}
      <ul className="flex flex-col gap-2">
        {data.attempts.map((a) => (
          <li key={a.id}>
            <button
              className="w-full rounded-2xl text-left"
              onClick={async () => {
                setViewErr(null);
                try {
                  setView(await api<Result>(`/quiz/${a.id}`));
                } catch (e) {
                  setViewErr((e as Error).message);
                }
              }}
            >
              <Card className="flex items-center gap-3 p-4 hover:border-primary">
                <span className={cn('w-14 text-xl font-extrabold tabular-nums', a.percentage >= 70 ? 'text-safe' : a.percentage >= 50 ? 'text-warn' : 'text-danger')}>{a.percentage}%</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">
                    {name(a.category)} • {DIFFICULTY[a.difficulty]}
                  </span>
                  <span className="block text-xs text-muted">
                    {a.correct}/{a.total} acertos • {fmtDateTime(a.finishedAt)}
                  </span>
                </span>
                <ArrowRight className="size-4 text-muted" aria-hidden />
              </Card>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Quiz() {
  const [tab, setTab] = useState('jogar');
  const [quiz, setQuiz] = useState<Started | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  return (
    <>
      <PageHeader title="Quiz inteligente" icon={<Brain className="size-6" />} description="Teste o que você sabe sobre golpes e segurança digital. Correção automática com explicação de cada resposta." />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-4">
          <TabsTrigger value="jogar">
            <Play className="size-4" aria-hidden /> Jogar
          </TabsTrigger>
          <TabsTrigger value="historico">
            <History className="size-4" aria-hidden /> Desempenho
          </TabsTrigger>
        </TabsList>
        <TabsContent value="jogar" forceMount className="outline-none data-[state=inactive]:hidden">
          {result ? (
            <QuizResult
              r={result}
              onRestart={() => {
                setResult(null);
                setQuiz(null);
              }}
            />
          ) : quiz ? (
            <Play_
              quiz={quiz}
              onFinish={(r) => {
                setResult(r);
                window.scrollTo({ top: 0 });
              }}
            />
          ) : (
            <Setup onStart={setQuiz} />
          )}
        </TabsContent>
        <TabsContent value="historico" className="outline-none">
          {tab === 'historico' && <HistoryTab />}
        </TabsContent>
      </Tabs>
    </>
  );
}
