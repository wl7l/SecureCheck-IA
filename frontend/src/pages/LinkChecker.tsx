import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Globe, Link2, ShieldQuestion } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Processing } from '@/components/Processing';
import { ResultView } from '@/components/ResultView';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Card, CardContent, CardHeader, CardTitle, Field, Input } from '@/components/ui/primitives';
import { Switch } from '@/components/ui/radix';
import { useRunner } from '@/hooks/useRunner';
import { api } from '@/lib/api';
import { askAssistantState } from '@/lib/assistant';
import type { Analysis } from '@/lib/types';

const TIPS = [
  'Confira o domínio principal: em “banco.com.br.seguro-login.top”, o site real é “seguro-login.top”.',
  'HTTPS (cadeado) só indica conexão criptografada — golpistas também usam cadeado.',
  'Links encurtados (bit.ly, encurtador.com.br…) escondem o endereço verdadeiro.',
  'Domínios registrados há poucos dias são comuns em golpes.',
  'Na dúvida, não clique: digite o endereço oficial no navegador ou use o app da empresa.',
];

export default function LinkChecker() {
  const [url, setUrl] = useState('');
  const [network, setNetwork] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const runner = useRunner<Analysis>();
  const navigate = useNavigate();

  const submit = () => {
    setErr(null);
    const v = url.trim();
    if (v.length < 3) return setErr('Cole o link que deseja verificar.');
    if (/\s/.test(v)) return setErr('Informe apenas um link, sem espaços.');
    runner.run(() => api<Analysis>('/links/check', { body: { url: v, networkChecks: network } }));
  };

  if (runner.busy)
    return (
      <>
        <PageHeader title="Verificando link…" icon={<Link2 className="size-6" />} />
        <Processing done={runner.phase === 'finishing'} onFinished={runner.finish} />
      </>
    );

  if (runner.phase === 'done' && runner.result)
    return (
      <>
        <PageHeader
          title="Resultado do link"
          icon={<Link2 className="size-6" />}
          description={<span className="break-all font-mono text-sm">{runner.result.title}</span>}
          actions={
            <Button variant="outline" onClick={runner.reset}>
              Verificar outro link
            </Button>
          }
        />
        <ResultView analysis={runner.result} onAskAssistant={() => navigate('/assistente', { state: askAssistantState(runner.result!) })} />
      </>
    );

  return (
    <>
      <PageHeader
        title="Detector de links"
        icon={<Link2 className="size-6" />}
        description="Verifique um link antes de clicar. O SecureCheck analisa o endereço, o domínio, redirecionamentos, certificado e serviços de reputação — sem abrir a página."
      />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <CardContent className="flex flex-col gap-5 pt-5">
            <form
              className="flex flex-col gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <Field label="Link para verificar" hint="Ex.: https://exemplo.com/promocao ou bit.ly/abc123">
                {(p) => <Input {...p} type="text" inputMode="url" autoComplete="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Cole o link aqui" />}
              </Field>
              <label className="flex items-start gap-3 rounded-xl border border-border p-3">
                <Switch checked={network} onCheckedChange={setNetwork} aria-describedby="net-desc" aria-label="Fazer verificações de rede" />
                <span>
                  <span className="block text-sm font-semibold">Verificações de rede</span>
                  <span id="net-desc" className="block text-xs text-muted">
                    Consulta DNS, redirecionamentos (só cabeçalhos), certificado HTTPS e idade do domínio. O conteúdo da página nunca é baixado. Desligue para analisar apenas o texto do endereço.
                  </span>
                </span>
              </label>
              {err && <Alert tone="error">{err}</Alert>}
              {runner.error && <ErrorBox error={runner.error} />}
              <Button type="submit" size="lg" className="self-start">
                <ShieldQuestion className="size-5" aria-hidden /> Verificar link
              </Button>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle as="h2" className="flex items-center gap-2 text-base">
              <Globe className="size-5 text-primary" aria-hidden /> Como ler um link
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed">
              {TIPS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
