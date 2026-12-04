import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { FileText, ImageIcon, Lock, MessageSquareText, ScanSearch, Upload, X } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Processing } from '@/components/Processing';
import { ResultView } from '@/components/ResultView';
import { ErrorBox } from '@/components/ErrorBox';
import { Button } from '@/components/ui/button';
import { Alert, Card, CardContent, Field, Input, Textarea } from '@/components/ui/primitives';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/radix';
import { useRunner } from '@/hooks/useRunner';
import { api } from '@/lib/api';
import { askAssistantState } from '@/lib/assistant';
import type { Analysis } from '@/lib/types';
import { cn } from '@/lib/utils';

const MAX_MB = 10;
const DOC_ACCEPT = '.pdf,.txt,.docx,.doc,.csv,.eml,.html,.htm,.rtf,.xlsx,.xls,.pptx,.zip,.rar,.7z,.exe,.msi,.apk,.bat,.cmd,.js,.vbs,.ps1,.jar,.scr,.lnk,.iso,.dmg';
const IMG_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/bmp';
type Tab = 'texto' | 'arquivo' | 'imagem';

function DropZone({ accept, file, onFile, kind }: { accept: string; file: File | null; onFile: (f: File | null) => void; kind: 'arquivo' | 'imagem' }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (kind === 'imagem' && file) {
      const u = URL.createObjectURL(file);
      setPreview(u);
      return () => URL.revokeObjectURL(u);
    }
    setPreview(null);
  }, [file, kind]);

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) onFile(f);
  };

  if (file)
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface-2 p-4 sm:flex-row sm:items-center">
        {preview ? (
          <img src={preview} alt="Pré-visualização da imagem enviada" className="max-h-48 rounded-xl border border-border object-contain sm:max-w-48" />
        ) : (
          <div className="grid size-14 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden>
            <FileText className="size-7" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{file.name}</p>
          <p className="text-sm text-muted">{(file.size / 1024).toFixed(file.size > 1024 * 1024 ? 0 : 1)} KB</p>
        </div>
        <Button variant="ghost" onClick={() => onFile(null)}>
          <X className="size-4" aria-hidden /> Trocar
        </Button>
      </div>
    );

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn('flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-8 text-center transition-colors', over ? 'border-primary bg-primary-soft' : 'border-border')}
    >
      <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary" aria-hidden>
        {kind === 'imagem' ? <ImageIcon className="size-7" /> : <Upload className="size-7" />}
      </div>
      <p className="font-semibold">{kind === 'imagem' ? 'Arraste o print aqui, cole com Ctrl+V' : 'Arraste o arquivo aqui'}</p>
      <p className="text-sm text-muted">ou</p>
      <Button variant="outline" onClick={() => input.current?.click()}>
        Escolher {kind === 'imagem' ? 'imagem' : 'arquivo'}
      </Button>
      <p className="text-xs text-muted">
        {kind === 'imagem' ? 'PNG, JPG, WEBP ou GIF' : 'PDF, TXT, DOCX, planilhas, compactados e outros'} • até {MAX_MB} MB
      </p>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="sr-only"
        aria-label={kind === 'imagem' ? 'Selecionar imagem' : 'Selecionar arquivo'}
        onChange={(e) => {
          onFile(e.target.files?.[0] ?? null);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export default function Analyze() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const tab = (['texto', 'arquivo', 'imagem'].includes(params.get('tipo') ?? '') ? params.get('tipo') : 'texto') as Tab;
  const [text, setText] = useState<string>((location.state as { text?: string } | null)?.text ?? '');
  const [context, setContext] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const runner = useRunner<Analysis>();

  const pick = useCallback((f: File | null, kind: 'arquivo' | 'imagem') => {
    setLocalError(null);
    if (f && f.size > MAX_MB * 1024 * 1024) {
      setLocalError(`O arquivo tem ${(f.size / 1024 / 1024).toFixed(1)} MB. O limite é ${MAX_MB} MB.`);
      return;
    }
    if (f && kind === 'imagem' && !f.type.startsWith('image/')) {
      setLocalError('Escolha uma imagem (PNG, JPG, WEBP ou GIF).');
      return;
    }
    if (kind === 'imagem') setImage(f);
    else setFile(f);
  }, []);

  // colar print (Ctrl+V) na aba de imagem
  useEffect(() => {
    if (tab !== 'imagem') return;
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      const f = item?.getAsFile();
      if (f) {
        e.preventDefault();
        pick(new File([f], `print-${Date.now()}.png`, { type: f.type }), 'imagem');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [tab, pick]);

  const submit = () => {
    setLocalError(null);
    if (tab === 'texto') {
      if (text.trim().length < 3) return setLocalError('Cole a mensagem, e-mail ou texto que deseja verificar.');
      return runner.run(() => api<Analysis>('/analyses/text', { body: { text, context: context || undefined } }));
    }
    const f = tab === 'arquivo' ? file : image;
    if (!f) return setLocalError(tab === 'arquivo' ? 'Escolha um arquivo para analisar.' : 'Escolha ou cole uma imagem para analisar.');
    const form = new FormData();
    form.append('file', f);
    if (context) form.append('context', context);
    return runner.run(() => api<Analysis>(tab === 'arquivo' ? '/analyses/file' : '/analyses/image', { form }));
  };

  if (runner.busy) {
    return (
      <>
        <PageHeader title="Analisando…" icon={<ScanSearch className="size-6" />} />
        <Processing done={runner.phase === 'finishing'} onFinished={runner.finish} />
      </>
    );
  }

  if (runner.phase === 'done' && runner.result) {
    const a = runner.result;
    return (
      <>
        <PageHeader
          title="Resultado da análise"
          icon={<ScanSearch className="size-6" />}
          actions={
            <Button variant="outline" onClick={runner.reset}>
              Analisar outro conteúdo
            </Button>
          }
        />
        <ResultView analysis={a} onAskAssistant={() => navigate('/assistente', { state: askAssistantState(a) })} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Nova análise"
        icon={<ScanSearch className="size-6" />}
        description="Recebeu algo estranho? Cole a mensagem, envie o arquivo ou o print da conversa. O SecureCheck verifica os sinais de golpe e explica o que fazer."
      />
      <Tabs value={tab} onValueChange={(v) => setParams({ tipo: v }, { replace: true })}>
        <TabsList aria-label="Tipo de conteúdo">
          <TabsTrigger value="texto">
            <MessageSquareText className="size-4" aria-hidden /> Texto ou mensagem
          </TabsTrigger>
          <TabsTrigger value="arquivo">
            <FileText className="size-4" aria-hidden /> Arquivo
          </TabsTrigger>
          <TabsTrigger value="imagem">
            <ImageIcon className="size-4" aria-hidden /> Print / imagem
          </TabsTrigger>
        </TabsList>

        <Card className="mt-4">
          <CardContent className="flex flex-col gap-5 pt-5">
            <TabsContent value="texto" className="outline-none">
              <Field label="Conteúdo para verificar" hint={`${text.length.toLocaleString('pt-BR')} / 20.000 caracteres. Pode colar SMS, WhatsApp, e-mail, anúncio…`}>
                {(p) => (
                  <Textarea
                    {...p}
                    value={text}
                    maxLength={20000}
                    onChange={(e) => setText(e.target.value)}
                    rows={9}
                    placeholder="Ex.: Seu CPF será bloqueado hoje. Regularize agora pelo link: http://..."
                  />
                )}
              </Field>
            </TabsContent>
            <TabsContent value="arquivo" className="outline-none">
              <DropZone kind="arquivo" accept={DOC_ACCEPT} file={file} onFile={(f) => pick(f, 'arquivo')} />
              <p className="mt-3 flex items-start gap-2 text-xs text-muted">
                <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                Arquivos nunca são abertos ou executados: o SecureCheck só lê o conteúdo em memória (PDF, DOCX, TXT) e inspeciona a estrutura dos demais. Nada é guardado.
              </p>
            </TabsContent>
            <TabsContent value="imagem" className="outline-none">
              <DropZone kind="imagem" accept={IMG_ACCEPT} file={image} onFile={(f) => pick(f, 'imagem')} />
              <p className="mt-3 text-xs text-muted">O texto do print é reconhecido automaticamente (OCR) e, se houver IA configurada, a imagem também é avaliada visualmente.</p>
            </TabsContent>

            <Field label="Contexto (opcional)" hint="Ex.: “chegou por WhatsApp de um número desconhecido”. Ajuda a análise.">
              {(p) => <Input {...p} value={context} maxLength={1000} onChange={(e) => setContext(e.target.value)} placeholder="De onde veio? Quem enviou?" />}
            </Field>

            {localError && <Alert tone="error">{localError}</Alert>}
            {runner.error && <ErrorBox error={runner.error} />}

            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={submit}>
                <ScanSearch className="size-5" aria-hidden /> Analisar agora
              </Button>
              <p className="text-xs text-muted">Dados pessoais (CPF, cartão, telefone) são mascarados antes de salvar no histórico.</p>
            </div>
          </CardContent>
        </Card>
      </Tabs>
    </>
  );
}
