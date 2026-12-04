import { lazy, Suspense, useEffect } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import {
  ArrowRight, BookOpen, Bot, Brain, FileText, GraduationCap, ImageIcon, Lightbulb, Link2, LockKeyhole, MessageCircle, MessageSquareText, Radar, ScanSearch, ShieldAlert, ShieldCheck, ShieldX, Sparkles,
} from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { AppIcon } from '@/components/Logo';
import { VerdictBadge } from '@/components/ResultView';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, Progress, Skeleton, Spinner } from '@/components/ui/primitives';
import { useApi } from '@/hooks/useApi';
import type { AnalysisSummary } from '@/lib/types';
import { CONTENT_TYPE, greeting, relative } from '@/lib/utils';
import type { DailyPoint } from '@/components/DailyChart';

const DailyChart = lazy(() => import('@/components/DailyChart').then((m) => ({ default: m.DailyChart })));

interface Dashboard {
  totals: { safe: number; suspicious: number; high_risk: number; total: number };
  byType: Partial<Record<'text' | 'file' | 'image' | 'link', number>>;
  daily: DailyPoint[];
  recent: AnalysisSummary[];
  indicators: { lessonsCompleted: number; lessonsTotal: number; quizAttempts: number; quizAverage: number | null; readiness: number | null; riskyShare: number | null };
  tips: string[];
  ai: { available: boolean; engine: string | null };
}

const SHORTCUTS = [
  { to: '/analisar?tipo=texto', label: 'Analisar mensagem', desc: 'SMS, WhatsApp, e-mail', icon: MessageSquareText },
  { to: '/links', label: 'Verificar link', desc: 'Antes de clicar', icon: Link2 },
  { to: '/analisar?tipo=imagem', label: 'Enviar print', desc: 'Captura de tela', icon: ImageIcon },
  { to: '/analisar?tipo=arquivo', label: 'Verificar arquivo', desc: 'PDF, DOCX, anexos', icon: FileText },
];

function Stat({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{label}</p>
        <span className={tone} aria-hidden>
          {icon}
        </span>
      </div>
      <p className="mt-2 text-3xl font-extrabold tabular-nums">{value.toLocaleString('pt-BR')}</p>
    </Card>
  );
}

function DashboardView({ data }: { data: Dashboard }) {

  const { totals, indicators: ind } = data;

  return (
    <>
      <PageHeader
        title={`${greeting()}!`}
        description="Seu painel de proteção digital. Os números abaixo vêm das análises e estudos feitos neste navegador."
        actions={
          <Button asChild size="lg">
            <Link to="/analisar">
              <ScanSearch className="size-5" aria-hidden /> Nova análise
            </Link>
          </Button>
        }
      />

      {!data.ai.available && (
        <Alert tone="warn" title="IA não configurada no servidor" className="mb-4">
          As análises continuam funcionando com a inspeção técnica (padrões de golpe, links, arquivos), mas sem a avaliação por inteligência artificial. O administrador pode configurar a chave conforme o README.
        </Alert>
      )}

      <section aria-labelledby="atalhos" className="mb-6">
        <h2 id="atalhos" className="sr-only">
          Atalhos
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {SHORTCUTS.map((s) => (
            <Link key={s.to} to={s.to} className="group rounded-2xl">
              <Card className="flex h-full items-center gap-3 p-4 transition-colors group-hover:border-primary">
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden>
                  <s.icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold leading-tight">{s.label}</p>
                  <p className="text-xs text-muted">{s.desc}</p>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="numeros" className="mb-6">
        <h2 id="numeros" className="sr-only">
          Suas análises
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Análises realizadas" value={totals.total} icon={<ScanSearch className="size-5" />} tone="text-primary" />
          <Stat label="Seguros" value={totals.safe} icon={<ShieldCheck className="size-5" />} tone="text-safe" />
          <Stat label="Suspeitos" value={totals.suspicious} icon={<ShieldAlert className="size-5" />} tone="text-warn" />
          <Stat label="Alto risco" value={totals.high_risk} icon={<ShieldX className="size-5" />} tone="text-danger" />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Últimos 14 dias</CardTitle>
            <CardDescription>
              Análises por dia e classificação
              {ind.riskyShare != null && ` • ${ind.riskyShare}% do total com algum risco`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {totals.total === 0 ? (
              <EmptyState icon={<ScanSearch className="size-7" />} title="Nenhuma análise ainda">
                Faça sua primeira verificação e acompanhe aqui a evolução.
              </EmptyState>
            ) : (
              <Suspense fallback={<Spinner />}>
                <DailyChart data={data.daily} />
              </Suspense>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Seu preparo</CardTitle>
            <CardDescription>Combina estudos concluídos e desempenho no quiz</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-sm font-semibold">Índice de preparo</span>
                <span className="text-2xl font-extrabold tabular-nums">{ind.readiness == null ? '—' : `${ind.readiness}%`}</span>
              </div>
              <Progress value={ind.readiness ?? 0} label="Índice de preparo" />
              {ind.readiness == null && <p className="mt-1 text-xs text-muted">Conclua um material ou um quiz para calcular.</p>}
            </div>
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span>Materiais concluídos</span>
                <span className="font-semibold tabular-nums">
                  {ind.lessonsCompleted}/{ind.lessonsTotal}
                </span>
              </div>
              <Progress value={(ind.lessonsCompleted / Math.max(1, ind.lessonsTotal)) * 100} label="Materiais concluídos" tone="safe" />
            </div>
            <div className="flex justify-between text-sm">
              <span>Quizzes feitos</span>
              <span className="font-semibold tabular-nums">{ind.quizAttempts}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Média de acertos</span>
              <span className="font-semibold tabular-nums">{ind.quizAverage == null ? '—' : `${ind.quizAverage}%`}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link to="/biblioteca">
                  <BookOpen className="size-4" aria-hidden /> Estudar
                </Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link to="/quiz">
                  <Brain className="size-4" aria-hidden /> Fazer quiz
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Análises recentes</CardTitle>
            {data.recent.length > 0 && (
              <Button asChild variant="link" size="sm">
                <Link to="/historico">
                  Ver tudo <ArrowRight className="size-4" aria-hidden />
                </Link>
              </Button>
            )}
          </CardHeader>
          <CardContent>
            {data.recent.length === 0 ? (
              <p className="text-sm text-muted">Suas análises aparecerão aqui.</p>
            ) : (
              <ul className="divide-y divide-border">
                {data.recent.map((a) => (
                  <li key={a.id}>
                    <Link to={`/analises/${a.id}`} className="flex items-center gap-3 rounded-lg py-3 hover:bg-surface-2">
                      <VerdictBadge verdict={a.verdict} />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium">{a.title}</span>
                      <span className="shrink-0 text-xs text-muted">
                        {CONTENT_TYPE[a.contentType]} • {relative(a.createdAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="size-5 text-warn" aria-hidden /> Dicas de hoje
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3 text-sm leading-relaxed">
              {data.tips.map((t) => (
                <li key={t} className="rounded-xl bg-surface-2 p-3">
                  {t}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link to="/assistente" className="rounded-2xl">
          <Card className="flex items-center gap-3 p-4 hover:border-primary">
            <MessageCircle className="size-6 text-primary" aria-hidden />
            <div>
              <p className="font-semibold">Assistente de segurança</p>
              <p className="text-sm text-muted">Tire dúvidas em linguagem simples</p>
            </div>
          </Card>
        </Link>
        <Link to="/ameacas" className="rounded-2xl">
          <Card className="flex items-center gap-3 p-4 hover:border-primary">
            <Radar className="size-6 text-primary" aria-hidden />
            <div>
              <p className="font-semibold">Painel de ameaças</p>
              <p className="text-sm text-muted">Alertas e notícias de fontes verificáveis</p>
            </div>
          </Card>
        </Link>
      </div>
    </>
  );
}

const FEATURES = [
  { icon: ScanSearch, title: 'Análise com IA', text: 'Mensagens, e-mails, PDFs, documentos e prints avaliados por inteligência artificial e por inspeção técnica.' },
  { icon: Link2, title: 'Detector de links', text: 'Domínio, encurtadores, redirecionamentos, certificado e reputação — sem abrir a página.' },
  { icon: Bot, title: 'Assistente de segurança', text: 'Tire dúvidas em linguagem simples, com exemplos e indicações de estudo.' },
  { icon: GraduationCap, title: 'Biblioteca e quiz', text: '12 materiais em 6 categorias e um quiz inteligente com correção explicada.' },
  { icon: Radar, title: 'Painel de ameaças', text: 'Alertas e notícias de fontes oficiais e especializadas, sempre com origem e data.' },
  { icon: LockKeyhole, title: 'Privacidade primeiro', text: 'Nada é executado, arquivos não ficam guardados e dados pessoais são mascarados.' },
];

function Landing() {
  useEffect(() => {
    document.title = 'SecureCheck — Análise de golpes e segurança digital com IA';
  }, []);
  return (
    <div className="flex flex-col gap-14">
      <section className="grid items-center gap-10 pt-4 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-sm font-semibold text-primary">
            <Sparkles className="size-4" aria-hidden /> Segurança digital para todas as idades
          </p>
          <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
            Desconfiou? <span className="text-primary">Verifique</span> antes de clicar, pagar ou responder.
          </h1>
          <p className="mt-4 max-w-xl text-lg text-muted">
            O SecureCheck analisa mensagens, links, arquivos e prints suspeitos com inteligência artificial e explica, em linguagem simples, o risco e o que fazer.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/analisar">
                Analisar agora <ArrowRight className="size-5" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/links">Verificar um link</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted">
            Grátis e sem cadastro: não pedimos nome, e-mail nem senha. Seu histórico fica ligado só a este navegador.
          </p>
        </div>
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5 }} className="relative mx-auto w-full max-w-sm" aria-hidden>
          <div className="absolute inset-6 rounded-full bg-primary/20 blur-3xl" />
          <Card className="relative p-5">
            <div className="flex items-center gap-3">
              <AppIcon className="size-10" />
              <div>
                <p className="text-sm font-bold">Resultado da análise</p>
                <p className="text-xs text-muted">Mensagem de WhatsApp</p>
              </div>
            </div>
            <div className="mt-4 rounded-xl bg-danger-soft p-3">
              <p className="flex items-center gap-2 font-extrabold text-danger">
                <ShieldX className="size-5" /> Alto risco • 92%
              </p>
              <p className="mt-1 text-sm">Pedido de código de verificação com urgência: tentativa de clonar o WhatsApp.</p>
            </div>
            <ul className="mt-3 flex flex-col gap-1.5 text-sm">
              <li>⚠️ Pede o código de 6 dígitos</li>
              <li>⚠️ Pressão de tempo (“urgente”)</li>
              <li>✅ Não envie o código • ative a verificação em duas etapas</li>
            </ul>
          </Card>
        </motion.div>
      </section>

      <section aria-labelledby="recursos">
        <h2 id="recursos" className="mb-5 text-2xl font-extrabold">
          Tudo o que você precisa para se proteger
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Card key={f.title} className="p-5">
              <div className="mb-3 grid size-11 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden>
                <f.icon className="size-5" />
              </div>
              <h3 className="font-bold">{f.title}</h3>
              <p className="mt-1 text-sm text-muted">{f.text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3" aria-label="Classificações">
        {(['safe', 'suspicious', 'high_risk'] as const).map((v) => (
          <Card key={v} className="flex items-start gap-3 p-4">
            <VerdictBadge verdict={v} />
            <p className="text-sm text-muted">
              {v === 'safe' ? 'Nenhum indício relevante encontrado — mesmo assim, atenção sempre.' : v === 'suspicious' ? 'Há sinais que pedem cuidado e confirmação por canal oficial.' : 'Fortes indícios de golpe: não clique, não pague, não responda.'}
            </p>
          </Card>
        ))}
      </section>

      <p className="text-center text-sm text-muted">
        Nenhuma ferramenta garante 100% de segurança. O SecureCheck ajuda você a decidir com mais informação. <Link to="/sobre" className="text-primary underline">Saiba mais</Link>
      </p>
    </div>
  );
}

export default function Home() {
  const { data, error, loading, reload } = useApi<Dashboard>('/dashboard');
  if (loading && !data)
    return (
      <div className="grid gap-4">
        <Skeleton className="h-16 w-2/3" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  // quem ainda não usou nada vê a apresentação; depois da primeira análise/estudo, o painel
  const used = data.totals.total > 0 || data.indicators.lessonsCompleted > 0 || data.indicators.quizAttempts > 0;
  return used ? <DashboardView data={data} /> : <Landing />;
}
