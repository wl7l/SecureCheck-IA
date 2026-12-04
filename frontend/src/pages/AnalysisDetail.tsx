import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, FileSearch, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { ResultView } from '@/components/ResultView';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { askAssistantState } from '@/lib/assistant';
import type { Analysis } from '@/lib/types';

export default function AnalysisDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error, loading, reload } = useApi<Analysis>(`/analyses/${id}`);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <PageHeader
        title={data?.title ?? 'Análise'}
        icon={<FileSearch className="size-6" />}
        actions={
          <>
            <Button asChild variant="ghost">
              <Link to="/historico">
                <ArrowLeft className="size-4" aria-hidden /> Histórico
              </Link>
            </Button>
            {data && (
              <Button variant="outline" onClick={() => setConfirm(true)}>
                <Trash2 className="size-4" aria-hidden /> Excluir
              </Button>
            )}
          </>
        }
      />
      {loading && <Spinner />}
      {error && <ErrorBox error={error} onRetry={error.status === 404 ? undefined : reload} />}
      {data && <ResultView analysis={data} onAskAssistant={() => navigate('/assistente', { state: askAssistantState(data) })} />}
      <Dialog open={confirm} onOpenChange={setConfirm} title="Excluir esta análise?" description="Ela será removida do seu histórico de forma permanente.">
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            loading={deleting}
            onClick={async () => {
              setDeleting(true);
              try {
                await api(`/analyses/${id}`, { method: 'DELETE' });
                navigate('/historico', { replace: true });
              } finally {
                setDeleting(false);
              }
            }}
          >
            Excluir
          </Button>
        </div>
      </Dialog>
    </>
  );
}
