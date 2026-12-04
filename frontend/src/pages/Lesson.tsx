import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { LessonBlocks } from '@/components/LessonBlocks';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Badge, Card, Spinner } from '@/components/ui/primitives';
import { Switch } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { usePrefs } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { Lesson } from '@/lib/types';
import { DIFFICULTY } from '@/lib/utils';

export default function LessonPage() {
  const { id } = useParams();
  const { prefs } = usePrefs();
  const { data, error, loading, reload, setData } = useApi<Lesson & { completed: boolean }>(`/library/${id}`);
  const [easy, setEasy] = useState(prefs.easyMode);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState<string | null>(null);

  useEffect(() => setEasy(prefs.easyMode), [prefs.easyMode, id]);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox error={error} onRetry={error.status === 404 ? undefined : reload} />;
  if (!data) return null;
  const blocks = easy && data.easy.length ? data.easy : data.normal;

  const toggleDone = async () => {
    setSaving(true);
    setSaveErr(null);
    try {
      await api(`/library/${data.id}/progress`, { method: 'PUT', body: { completed: !data.completed } });
      setData({ ...data, completed: !data.completed });
    } catch (e) {
      setSaveErr((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="mb-3">
        <Link to="/biblioteca">
          <ArrowLeft className="size-4" aria-hidden /> Biblioteca
        </Link>
      </Button>
      <PageHeader title={data.title} icon={<BookOpen className="size-6" />} description={data.summary} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone="primary">{data.category.name}</Badge>
        <Badge>{DIFFICULTY[data.difficulty]}</Badge>
        <Badge>
          <Clock className="size-3.5" aria-hidden /> {data.minutes} min
        </Badge>
        {data.completed && (
          <Badge tone="safe">
            <CheckCircle2 className="size-3.5" aria-hidden /> Concluído
          </Badge>
        )}
      </div>

      {data.easy.length > 0 && (
        <Card className="mb-6 flex items-center justify-between gap-3 p-4">
          <label htmlFor="easy-switch" className="flex items-center gap-2 text-sm">
            <Sparkles className="size-5 text-primary" aria-hidden />
            <span>
              <strong>Versão simplificada</strong>
              <span className="block text-muted">Frases curtas, linguagem do dia a dia.</span>
            </span>
          </label>
          <Switch id="easy-switch" checked={easy} onCheckedChange={setEasy} />
        </Card>
      )}

      <LessonBlocks key={easy ? 'easy' : 'normal'} blocks={blocks} />

      <Card className="mt-10 flex flex-col items-center gap-3 p-6 text-center">
        <p className="font-semibold">{data.completed ? 'Você concluiu este material. 🎉' : 'Terminou a leitura?'}</p>
        <Button onClick={toggleDone} loading={saving} variant={data.completed ? 'outline' : 'primary'} size="lg">
          <CheckCircle2 className="size-5" aria-hidden /> {data.completed ? 'Marcar como não concluído' : 'Marcar como concluído'}
        </Button>
        {saveErr && <Alert tone="error">{saveErr}</Alert>}
      </Card>

      <nav className="mt-6 flex flex-col justify-between gap-3 sm:flex-row" aria-label="Outros materiais">
        {data.prev ? (
          <Button asChild variant="outline" className="h-auto justify-start py-2 text-left whitespace-normal">
            <Link to={`/biblioteca/${data.prev.id}`}>
              <ArrowLeft className="size-4" aria-hidden /> {data.prev.title}
            </Link>
          </Button>
        ) : (
          <span />
        )}
        {data.next && (
          <Button asChild variant="outline" className="h-auto justify-end py-2 text-right whitespace-normal">
            <Link to={`/biblioteca/${data.next.id}`}>
              {data.next.title} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Button>
        )}
      </nav>
    </article>
  );
}
