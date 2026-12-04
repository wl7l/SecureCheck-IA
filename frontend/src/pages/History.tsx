import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, Download, FileText, History as HistoryIcon, ImageIcon, Link2, MessageSquareText, Search, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { VerdictBadge } from '@/components/ResultView';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Card, EmptyState, Field, Input, Label, Select, Skeleton } from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { api, download } from '@/lib/api';
import type { AnalysisSummary, ContentType, Paged } from '@/lib/types';
import { CONTENT_TYPE, fmtDateTime } from '@/lib/utils';

const TYPE_ICON: Record<ContentType, typeof FileText> = { text: MessageSquareText, file: FileText, image: ImageIcon, link: Link2 };

const iso = (d: Date) => d.toISOString().slice(0, 10);
function periodRange(p: string): { from?: string; to?: string } {
  const now = new Date();
  const back = (days: number) => iso(new Date(now.getTime() - days * 86400000));
  switch (p) {
    case 'hoje':
      return { from: iso(now) };
    case '7d':
      return { from: back(6) };
    case '30d':
      return { from: back(29) };
    case '90d':
      return { from: back(89) };
    default:
      return {};
  }
}

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const verdict = params.get('verdict') ?? '';
  const type = params.get('type') ?? '';
  const period = params.get('period') ?? '';
  const customFrom = params.get('from') ?? '';
  const customTo = params.get('to') ?? '';
  const page = Number(params.get('page') ?? '1') || 1;
  const [search, setSearch] = useState(q);
  const [toDelete, setToDelete] = useState<AnalysisSummary | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [exportErr, setExportErr] = useState<string | null>(null);

  // debounce da busca
  useEffect(() => {
    const t = setTimeout(() => {
      if (search !== q) set({ q: search });
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const filterQs = useMemo(() => {
    const range = period === 'custom' ? { from: customFrom || undefined, to: customTo || undefined } : periodRange(period);
    const s = new URLSearchParams();
    if (q) s.set('q', q);
    if (verdict) s.set('verdict', verdict);
    if (type) s.set('type', type);
    if (range.from) s.set('from', range.from);
    if (range.to) s.set('to', range.to);
    return s.toString();
  }, [q, verdict, type, period, customFrom, customTo]);

  const { data, error, loading, reload } = useApi<Paged<AnalysisSummary>>(`/analyses?${filterQs}&page=${page}&pageSize=10`);

  function set(patch: Record<string, string>) {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const hasFilters = Boolean(q || verdict || type || period);

  const doExport = async (fmt: 'csv' | 'pdf') => {
    setExportErr(null);
    try {
      await download(`/analyses/export.${fmt}?${filterQs}`, `securecheck-historico.${fmt}`);
    } catch (e) {
      setExportErr((e as Error).message);
    }
  };

  return (
    <>
      <PageHeader
        title="Histórico"
        icon={<HistoryIcon className="size-6" />}
        description="Todas as suas análises, com busca e filtros. Só você tem acesso a elas."
        actions={
          <>
            <Button variant="outline" onClick={() => doExport('csv')} disabled={!data?.total}>
              <Download className="size-4" aria-hidden /> CSV
            </Button>
            <Button variant="outline" onClick={() => doExport('pdf')} disabled={!data?.total}>
              <Download className="size-4" aria-hidden /> PDF
            </Button>
          </>
        }
      />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2 lg:col-span-1">
            <Field label="Buscar">
              {(p) => (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                  <Input {...p} type="search" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Título ou resumo" />
                </div>
              )}
            </Field>
          </div>
          <Field label="Classificação">
            {(p) => (
              <Select {...p} value={verdict} onChange={(e) => set({ verdict: e.target.value })}>
                <option value="">Todas</option>
                <option value="safe">🟢 Seguro</option>
                <option value="suspicious">🟡 Suspeito</option>
                <option value="high_risk">🔴 Alto risco</option>
              </Select>
            )}
          </Field>
          <Field label="Tipo">
            {(p) => (
              <Select {...p} value={type} onChange={(e) => set({ type: e.target.value })}>
                <option value="">Todos</option>
                {Object.entries(CONTENT_TYPE).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Período">
            {(p) => (
              <Select {...p} value={period} onChange={(e) => set({ period: e.target.value, from: '', to: '' })}>
                <option value="">Todo o período</option>
                <option value="hoje">Hoje</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
                <option value="90d">Últimos 90 dias</option>
                <option value="custom">Personalizado…</option>
              </Select>
            )}
          </Field>
        </div>
        {period === 'custom' && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:w-1/2">
            <Field label="De">{(p) => <Input {...p} type="date" value={customFrom} max={customTo || undefined} onChange={(e) => set({ from: e.target.value, period: 'custom' })} />}</Field>
            <Field label="Até">{(p) => <Input {...p} type="date" value={customTo} min={customFrom || undefined} onChange={(e) => set({ to: e.target.value, period: 'custom' })} />}</Field>
          </div>
        )}
        {hasFilters && (
          <Button
            variant="link"
            size="sm"
            className="mt-2"
            onClick={() => {
              setSearch('');
              setParams({}, { replace: true });
            }}
          >
            Limpar filtros
          </Button>
        )}
      </Card>

      {exportErr && <Alert tone="error" className="mb-4">{exportErr}</Alert>}
      {error && <ErrorBox error={error} onRetry={reload} />}

      {loading && !data && (
        <div className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      )}

      {data && data.items.length === 0 && (
        <EmptyState
          icon={<HistoryIcon className="size-7" />}
          title={hasFilters ? 'Nada encontrado com esses filtros' : 'Nenhuma análise ainda'}
          action={
            !hasFilters && (
              <Button asChild>
                <Link to="/analisar">Fazer a primeira análise</Link>
              </Button>
            )
          }
        >
          {hasFilters ? 'Tente mudar a busca ou o período.' : 'Quando você analisar mensagens, links, arquivos ou prints, eles aparecem aqui.'}
        </EmptyState>
      )}

      {data && data.items.length > 0 && (
        <>
          <p className="mb-2 text-sm text-muted" aria-live="polite">
            {data.total} análise(s) encontrada(s)
          </p>
          <ul className="flex flex-col gap-2">
            {data.items.map((a) => {
              const Icon = TYPE_ICON[a.contentType];
              return (
                <li key={a.id}>
                  <Card className="flex items-center gap-3 p-3 sm:p-4">
                    <div className="hidden size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted sm:grid" aria-hidden>
                      <Icon className="size-5" />
                    </div>
                    <Link to={`/analises/${a.id}`} className="min-w-0 flex-1 rounded-lg">
                      <div className="flex flex-wrap items-center gap-2">
                        <VerdictBadge verdict={a.verdict} />
                        <span className="text-xs text-muted">
                          {CONTENT_TYPE[a.contentType]} • {fmtDateTime(a.createdAt)} • risco {a.riskScore}%
                        </span>
                      </div>
                      <p className="mt-1 truncate font-semibold">{a.title}</p>
                      <p className="line-clamp-1 text-sm text-muted">{a.summary}</p>
                    </Link>
                    <Button variant="ghost" size="icon" aria-label={`Excluir análise: ${a.title}`} onClick={() => setToDelete(a)}>
                      <Trash2 className="size-5" />
                    </Button>
                  </Card>
                </li>
              );
            })}
          </ul>
          <nav className="mt-4 flex items-center justify-between gap-2" aria-label="Paginação">
            <Button variant="outline" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>
              <ChevronLeft className="size-4" aria-hidden /> Anterior
            </Button>
            <span className="text-sm text-muted">
              Página {page} de {pages}
            </span>
            <Button variant="outline" disabled={page >= pages} onClick={() => set({ page: String(page + 1) })}>
              Próxima <ChevronRight className="size-4" aria-hidden />
            </Button>
          </nav>
          <div className="mt-8 border-t border-border pt-4">
            <Button variant="ghost" className="text-danger" onClick={() => setClearOpen(true)}>
              <Trash2 className="size-4" aria-hidden /> Apagar todo o histórico
            </Button>
          </div>
        </>
      )}

      <Dialog open={Boolean(toDelete)} onOpenChange={(o) => !o && setToDelete(null)} title="Excluir esta análise?" description={toDelete?.title}>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setToDelete(null)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api(`/analyses/${toDelete!.id}`, { method: 'DELETE' });
                setToDelete(null);
                reload();
              } finally {
                setBusy(false);
              }
            }}
          >
            Excluir
          </Button>
        </div>
      </Dialog>

      <Dialog open={clearOpen} onOpenChange={setClearOpen} title="Apagar todo o histórico?" description="Todas as suas análises serão removidas permanentemente. Essa ação não pode ser desfeita.">
        <div className="flex flex-col gap-3">
          <Label htmlFor="confirm-apagar">
            Digite <strong>APAGAR</strong> para confirmar
          </Label>
          <Input id="confirm-apagar" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClearOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              disabled={confirmText !== 'APAGAR'}
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await api('/analyses', { method: 'DELETE', body: { confirm: 'APAGAR' } });
                  setClearOpen(false);
                  setConfirmText('');
                  setParams({}, { replace: true });
                  reload();
                } finally {
                  setBusy(false);
                }
              }}
            >
              Apagar tudo
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
