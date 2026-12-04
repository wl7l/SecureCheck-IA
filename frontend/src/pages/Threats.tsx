import { useMemo, useState } from 'react';
import { BadgeCheck, ExternalLink, Newspaper, Radar, RefreshCw, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, Progress, Skeleton } from '@/components/ui/primitives';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { CONTENT_TYPE, THREAT_LABEL, cn, fmtDate, fmtDateTime, relative } from '@/lib/utils';
import type { ContentType } from '@/lib/types';

interface NewsItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: string | null;
  source: string;
  sourceId: string;
  lang: 'pt' | 'en';
  kind: 'oficial' | 'pesquisa' | 'imprensa';
  tags: string[];
}
interface NewsRes {
  items: NewsItem[];
  sources: { id: string; ok: boolean; count?: number; error?: string }[];
  updatedAt: string;
  catalog: { id: string; name: string; site: string; lang: string; kind: string }[];
}
interface StatsRes {
  period: string;
  generatedAt: string;
  totals: { safe: number; suspicious: number; high_risk: number };
  byType: { type: ContentType; total: number; risky: number }[];
  threatTypes: { type: string; total: number }[];
}
interface Guidance {
  verifiedAt: string;
  items: { title: string; org: string; url: string; description: string }[];
}

const KIND: Record<NewsItem['kind'], { label: string; tone: 'primary' | 'safe' | 'neutral' }> = {
  oficial: { label: 'Fonte oficial', tone: 'safe' },
  pesquisa: { label: 'Pesquisa em segurança', tone: 'primary' },
  imprensa: { label: 'Imprensa', tone: 'neutral' },
};

function News() {
  const [lang, setLang] = useState<'all' | 'pt' | 'en'>('pt');
  const [tag, setTag] = useState('');
  const { data, error, loading, reload } = useApi<NewsRes>(`/threats/news?lang=${lang}&limit=60`);
  const tags = useMemo(() => [...new Set((data?.items ?? []).flatMap((i) => i.tags))].sort(), [data]);
  const items = (data?.items ?? []).filter((i) => !tag || i.tags.includes(tag));
  const failed = data?.sources.filter((s) => !s.ok) ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Idioma das notícias">
        {(
          [
            ['pt', 'Em português'],
            ['en', 'Internacionais'],
            ['all', 'Todas'],
          ] as const
        ).map(([v, l]) => (
          <Button key={v} size="sm" variant={lang === v ? 'primary' : 'outline'} aria-pressed={lang === v} onClick={() => setLang(v)}>
            {l}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={reload} aria-label="Atualizar notícias">
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden /> Atualizar
        </Button>
      </div>
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por assunto">
          <Button size="sm" variant={!tag ? 'secondary' : 'ghost'} aria-pressed={!tag} onClick={() => setTag('')}>
            Todos os assuntos
          </Button>
          {tags.map((t) => (
            <Button key={t} size="sm" variant={tag === t ? 'secondary' : 'ghost'} aria-pressed={tag === t} onClick={() => setTag(tag === t ? '' : t)}>
              {t}
            </Button>
          ))}
        </div>
      )}
      {error && <ErrorBox error={error} onRetry={reload} />}
      {failed.length > 0 && (
        <p className="text-xs text-muted">
          Algumas fontes não responderam agora ({failed.map((f) => data?.catalog.find((c) => c.id === f.id)?.name ?? f.id).join(', ')}). Exibindo as demais.
        </p>
      )}
      {loading && !data && [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
      {data && items.length === 0 && (
        <EmptyState icon={<Newspaper className="size-7" />} title="Nenhuma notícia encontrada">
          As fontes podem estar temporariamente indisponíveis. Tente novamente em instantes.
        </EmptyState>
      )}
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((n) => (
          <li key={n.id}>
            <Card className="flex h-full flex-col gap-2 p-4">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Badge tone={KIND[n.kind].tone}>
                  {n.kind === 'oficial' && <BadgeCheck className="size-3.5" aria-hidden />}
                  {KIND[n.kind].label}
                </Badge>
                <span className="font-semibold">{n.source}</span>
                {n.publishedAt && (
                  <time dateTime={n.publishedAt} className="text-muted" title={fmtDateTime(n.publishedAt)}>
                    • {relative(n.publishedAt)}
                  </time>
                )}
                {n.lang === 'en' && <Badge>EN</Badge>}
              </div>
              <h3 className="font-bold leading-snug">{n.title}</h3>
              {n.summary && <p className="line-clamp-3 text-sm text-muted">{n.summary}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1">
                  {n.tags.slice(0, 3).map((t) => (
                    <Badge key={t} tone="primary">
                      {t}
                    </Badge>
                  ))}
                </div>
                <a href={n.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary underline">
                  Ler na fonte <ExternalLink className="size-3.5" aria-hidden />
                  <span className="sr-only">(abre em nova aba: {n.source})</span>
                </a>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      {data && (
        <p className="text-xs text-muted">
          Atualizado {relative(data.updatedAt)}. Fontes: {data.catalog.map((c) => c.name).join(', ')}. O SecureCheck apenas reúne títulos e resumos; o conteúdo completo pertence a cada fonte.
        </p>
      )}
    </div>
  );
}

function Stats() {
  const { data, error, loading, reload } = useApi<StatsRes>('/threats/stats');
  if (loading && !data) return <Skeleton className="h-64" />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return null;
  const total = data.totals.safe + data.totals.suspicious + data.totals.high_risk;
  if (!total)
    return (
      <EmptyState icon={<Radar className="size-7" />} title="Ainda não há dados suficientes">
        As estatísticas da comunidade aparecem conforme as análises são feitas no SecureCheck.
      </EmptyState>
    );
  const maxThreat = Math.max(1, ...data.threatTypes.map((t) => t.total));
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        Números agregados e anônimos de todas as análises feitas no SecureCheck nos últimos {data.period}. Gerado em {fmtDateTime(data.generatedAt)}.
      </p>
      <div className="grid grid-cols-3 gap-3">
        {(
          [
            ['safe', 'Seguros', ShieldCheck, 'text-safe'],
            ['suspicious', 'Suspeitos', ShieldAlert, 'text-warn'],
            ['high_risk', 'Alto risco', ShieldX, 'text-danger'],
          ] as const
        ).map(([k, l, I, c]) => (
          <Card key={k} className="p-4">
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <I className={cn('size-4', c)} aria-hidden /> {l}
            </p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums">{data.totals[k]}</p>
            <p className="text-xs text-muted">{Math.round((data.totals[k] / total) * 100)}% do total</p>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle as="h3" className="text-base">
              Ameaças mais identificadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.threatTypes.length === 0 ? (
              <p className="text-sm text-muted">Nenhuma ameaça identificada no período.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {data.threatTypes.map((t) => (
                  <li key={t.type}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{THREAT_LABEL[t.type] ?? t.type}</span>
                      <span className="font-semibold tabular-nums">{t.total}</span>
                    </div>
                    <Progress value={(t.total / maxThreat) * 100} label={`${THREAT_LABEL[t.type] ?? t.type}: ${t.total}`} tone="danger" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle as="h3" className="text-base">
              Risco por tipo de conteúdo
            </CardTitle>
            <CardDescription>Parcela classificada como suspeita ou alto risco</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-3">
              {data.byType.map((t) => {
                const pct = Math.round((t.risky / Math.max(1, t.total)) * 100);
                return (
                  <li key={t.type}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{CONTENT_TYPE[t.type]}</span>
                      <span className="tabular-nums">
                        <strong>{pct}%</strong> de {t.total}
                      </span>
                    </div>
                    <Progress value={pct} label={`${CONTENT_TYPE[t.type]}: ${pct}% com risco`} tone="warn" />
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function GuidanceTab() {
  const { data, error, reload } = useApi<Guidance>('/threats/guidance');
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <Skeleton className="h-64" />;
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="info" title="Em caso de golpe">
        1) Não faça novos pagamentos nem envie códigos. 2) Avise seu banco pelo número do cartão ou app oficial (peça o MED, no caso de Pix). 3) Registre boletim de ocorrência (delegacia online do seu estado). 4) Troque senhas e ative a verificação em duas etapas.
      </Alert>
      <ul className="grid gap-3 md:grid-cols-2">
        {data.items.map((g) => (
          <li key={g.url}>
            <Card className="flex h-full flex-col gap-1.5 p-4">
              <p className="text-xs font-semibold text-muted">{g.org}</p>
              <h3 className="font-bold">{g.title}</h3>
              <p className="text-sm text-muted">{g.description}</p>
              <a href={g.url} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-9 items-center gap-1 pt-1 text-sm font-semibold text-primary underline">
                {new URL(g.url).hostname} <ExternalLink className="size-3.5" aria-hidden />
                <span className="sr-only">(abre em nova aba)</span>
              </a>
            </Card>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Links verificados em {fmtDate(data.verifiedAt + 'T12:00:00')}.</p>
    </div>
  );
}

export default function Threats() {
  return (
    <>
      <PageHeader
        title="Painel de ameaças"
        icon={<Radar className="size-6" />}
        description="Alertas e notícias de segurança de fontes verificáveis, sempre com origem e data, além de estatísticas da comunidade e orientações oficiais."
      />
      <Tabs defaultValue="noticias">
        <TabsList className="mb-4">
          <TabsTrigger value="noticias">Alertas e notícias</TabsTrigger>
          <TabsTrigger value="estatisticas">Estatísticas</TabsTrigger>
          <TabsTrigger value="orientacoes">Orientações oficiais</TabsTrigger>
        </TabsList>
        <TabsContent value="noticias" className="outline-none">
          <News />
        </TabsContent>
        <TabsContent value="estatisticas" className="outline-none">
          <Stats />
        </TabsContent>
        <TabsContent value="orientacoes" className="outline-none">
          <GuidanceTab />
        </TabsContent>
      </Tabs>
    </>
  );
}
