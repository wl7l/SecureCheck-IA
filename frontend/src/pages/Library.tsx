import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BookOpen, CheckCircle2, Clock, Fish, Globe, KeyRound, Search, Shield, ShoppingCart, Users } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { ErrorBox } from '@/components/ErrorBox';
import { Badge, Card, EmptyState, Field, Input, Progress, Select, Skeleton } from '@/components/ui/primitives';
import { useApi } from '@/hooks/useApi';
import type { Category, LessonSummary } from '@/lib/types';
import { DIFFICULTY, cn } from '@/lib/utils';

export const CATEGORY_ICON: Record<string, typeof Fish> = { fish: Fish, globe: Globe, users: Users, key: KeyRound, 'shopping-cart': ShoppingCart, shield: Shield };

interface LibraryResponse {
  categories: Category[];
  lessons: LessonSummary[];
  progress: { total: number; completed: number };
}

export default function Library() {
  const [params, setParams] = useSearchParams();
  const category = params.get('categoria') ?? '';
  const difficulty = params.get('nivel') ?? '';
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);

  const set = (patch: Record<string, string>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? n.set(k, v) : n.delete(k);
    setParams(n, { replace: true });
  };
  useEffect(() => {
    const t = setTimeout(() => search !== q && set({ q: search }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const qs = new URLSearchParams();
  if (category) qs.set('category', category);
  if (difficulty) qs.set('difficulty', difficulty);
  if (q) qs.set('q', q);
  const { data, error, loading, reload } = useApi<LibraryResponse>(`/library?${qs}`);
  const catName = (id: string) => data?.categories.find((c) => c.id === id)?.name ?? id;

  return (
    <>
      <PageHeader
        title="Biblioteca de estudos"
        icon={<BookOpen className="size-6" />}
        description="Materiais curtos e ilustrados, com exemplos reais, sinais de alerta e exercícios. Cada um tem também uma versão em linguagem simplificada."
      />

      {data && (
        <Card className="mb-5 flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:gap-6">
          <p className="text-sm font-semibold">
            Seu progresso: {data.progress.completed} de {data.progress.total} materiais
          </p>
          <Progress value={(data.progress.completed / Math.max(1, data.progress.total)) * 100} label="Progresso na biblioteca" tone="safe" className="sm:flex-1" />
        </Card>
      )}

      {/* categorias */}
      <section aria-labelledby="cats" className="mb-6">
        <h2 id="cats" className="mb-3 text-lg font-bold">
          Categorias
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {(data?.categories ?? []).map((c) => {
            const Icon = CATEGORY_ICON[c.icon] ?? Shield;
            const active = category === c.id;
            return (
              <button key={c.id} onClick={() => set({ categoria: active ? '' : c.id })} aria-pressed={active} className="rounded-2xl text-left">
                <Card className={cn('flex h-full flex-col gap-2 p-4 transition-colors hover:border-primary', active && 'border-primary bg-primary-soft')}>
                  <div className="flex items-center gap-2">
                    <Icon className="size-5 text-primary" aria-hidden />
                    <span className="font-bold leading-tight">{c.name}</span>
                  </div>
                  <p className="hidden text-xs text-muted sm:block">{c.description}</p>
                  <p className="mt-auto text-xs font-semibold text-muted">
                    {`${c.completed}/${c.total} concluídos`}
                  </p>
                </Card>
              </button>
            );
          })}
          {!data && loading && [0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </section>

      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_14rem]">
        <Field label="Buscar materiais">
          {(p) => (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input {...p} type="search" className="pl-9" placeholder="Ex.: Pix, WhatsApp, senha…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          )}
        </Field>
        <Field label="Nível">
          {(p) => (
            <Select {...p} value={difficulty} onChange={(e) => set({ nivel: e.target.value })}>
              <option value="">Todos</option>
              <option value="iniciante">Iniciante</option>
              <option value="intermediario">Intermediário</option>
              <option value="avancado">Avançado</option>
            </Select>
          )}
        </Field>
      </div>

      {error && <ErrorBox error={error} onRetry={reload} />}
      {data && data.lessons.length === 0 && (
        <EmptyState icon={<Search className="size-7" />} title="Nenhum material encontrado">
          Tente outra palavra ou remova os filtros.
        </EmptyState>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-live="polite">
        {data?.lessons.map((l) => (
          <li key={l.id}>
            <Link to={`/biblioteca/${l.id}`} className="group block h-full rounded-2xl">
              <Card className="flex h-full flex-col overflow-hidden transition-colors group-hover:border-primary">
                {l.image ? (
                  <img src={`/lessons/${l.image}`} alt="" loading="lazy" className="aspect-[16/9] w-full object-cover" />
                ) : (
                  <div className="grid aspect-[16/9] place-items-center bg-primary-soft text-primary" aria-hidden>
                    <BookOpen className="size-10" />
                  </div>
                )}
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone="primary">{catName(l.category)}</Badge>
                    <Badge>{DIFFICULTY[l.difficulty]}</Badge>
                    {l.completed && (
                      <Badge tone="safe">
                        <CheckCircle2 className="size-3.5" aria-hidden /> Concluído
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-bold leading-snug">{l.title}</h3>
                  <p className="line-clamp-3 text-sm text-muted">{l.summary}</p>
                  <p className="mt-auto flex items-center gap-1 pt-1 text-xs text-muted">
                    <Clock className="size-3.5" aria-hidden /> {l.minutes} min de leitura
                  </p>
                </div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
