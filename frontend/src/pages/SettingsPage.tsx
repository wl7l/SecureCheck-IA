import { useState } from 'react';
import { Link } from 'react-router';
import { Accessibility, Download, Settings, ShieldCheck, Trash2 } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Alert, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from '@/components/ui/primitives';
import { Dialog } from '@/components/ui/radix';
import { useApi } from '@/hooks/useApi';
import { api, download } from '@/lib/api';

export default function SettingsPage() {
  const ai = useApi<{ available: boolean; engine: string | null }>('/assistant/status');
  const [exportErr, setExportErr] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [delErr, setDelErr] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <PageHeader title="Configurações" icon={<Settings className="size-6" />} description="Privacidade, dados guardados e preferências. O SecureCheck não usa contas: tudo fica ligado a este navegador." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Accessibility className="size-5 text-primary" aria-hidden /> Aparência e acessibilidade
            </CardTitle>
            <CardDescription>Tema, tamanho do texto, alto contraste, modo fácil e animações.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/acessibilidade">Abrir central de acessibilidade</Link>
            </Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" aria-hidden /> Motor de análise
            </CardTitle>
            <CardDescription>Configurado no servidor pelo administrador.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            {ai.data ? (
              ai.data.available ? (
                <p>
                  IA ativa: <strong>{ai.data.engine}</strong>, combinada com a inspeção técnica local.
                </p>
              ) : (
                <p>IA não configurada: as análises usam apenas a inspeção técnica local.</p>
              )
            ) : (
              <p className="text-muted">Verificando…</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="size-5 text-primary" aria-hidden /> Baixar meus dados
            </CardTitle>
            <CardDescription>Cópia de tudo o que está guardado para este navegador (preferências, análises, quizzes e progresso), em JSON — direito previsto na LGPD.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button
              variant="outline"
              className="self-start"
              loading={exporting}
              onClick={async () => {
                setExportErr(null);
                setExporting(true);
                try {
                  await download('/me/export', 'securecheck-meus-dados.json');
                } catch (e) {
                  setExportErr((e as Error).message);
                } finally {
                  setExporting(false);
                }
              }}
            >
              <Download className="size-4" aria-hidden /> Exportar dados
            </Button>
            {exportErr && <Alert tone="error">{exportErr}</Alert>}
          </CardContent>
        </Card>
        <Card className="border-danger/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-danger">
              <Trash2 className="size-5" aria-hidden /> Apagar todos os meus dados
            </CardTitle>
            <CardDescription>Apaga definitivamente o histórico, os quizzes, o progresso e as preferências deste navegador. Não é possível desfazer. Dados sem uso por muito tempo também são apagados automaticamente.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="danger" onClick={() => setOpen(true)}>
              Apagar meus dados
            </Button>
          </CardContent>
        </Card>
      </div>
      <p className="mt-6 text-sm text-muted">
        Leia a <Link to="/privacidade" className="text-primary underline">política de privacidade</Link> para saber como seus dados são tratados.
      </p>

      <Dialog open={open} onOpenChange={setOpen} title="Apagar todos os dados?" description="Histórico, quizzes, progresso e preferências serão apagados para sempre. Para confirmar, digite APAGAR.">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setDelErr(null);
            setDeleting(true);
            try {
              await api('/me', { method: 'DELETE', body: { confirm: 'APAGAR' } });
              localStorage.removeItem('securecheck:prefs');
              // recarrega para limpar tudo o que estava em memória
              window.location.assign('/');
            } catch (err) {
              setDelErr((err as Error).message);
            } finally {
              setDeleting(false);
            }
          }}
        >
          <Label htmlFor="del-confirm">Digite APAGAR</Label>
          <Input id="del-confirm" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {delErr && <Alert tone="error">{delErr}</Alert>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" loading={deleting} disabled={confirm.trim().toUpperCase() !== 'APAGAR'}>
              Apagar para sempre
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
