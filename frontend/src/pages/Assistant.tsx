import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import Markdown from 'react-markdown';
import { Bot, MessageCircle, RotateCcw, ScanSearch, Send, Square, User } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Alert, Card, Spinner, Textarea } from '@/components/ui/primitives';
import { useApi } from '@/hooks/useApi';
import { streamSSE, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Msg {
  role: 'user' | 'assistant';
  content: string;
}

const KEY = 'securecheck:chat';
const SUGGESTIONS = [
  'Recebi um SMS dizendo que meu CPF será bloqueado. É golpe?',
  'Como ativar a verificação em duas etapas no WhatsApp?',
  'Como saber se uma loja online é confiável?',
  'Caí em um golpe do Pix. O que faço agora?',
  'Como criar uma senha forte e fácil de lembrar?',
  'Como proteger meus pais idosos de golpes por telefone?',
];

/** Converte as referências [[licao:ID]] do assistente em links para a biblioteca. */
const withLessonLinks = (t: string) => t.replace(/\[\[licao:([a-z0-9-]{1,60})\]\]/gi, (_m, id: string) => `[📘 Abrir material de estudo](/biblioteca/${id})`);

function Message({ m, streaming, onAnalyze }: { m: Msg; streaming?: boolean; onAnalyze?: () => void }) {
  const mine = m.role === 'user';
  return (
    <li className={cn('flex gap-3', mine && 'flex-row-reverse')}>
      <div className={cn('grid size-9 shrink-0 place-items-center rounded-full', mine ? 'bg-primary text-primary-fg' : 'bg-primary-soft text-primary')} aria-hidden>
        {mine ? <User className="size-4" /> : <Bot className="size-5" />}
      </div>
      <div className={cn('flex max-w-[85%] flex-col gap-1', mine && 'items-end')}>
        <span className="sr-only">{mine ? 'Você disse:' : 'Assistente:'}</span>
        <div className={cn('rounded-2xl px-4 py-2.5 text-[0.95rem] leading-relaxed', mine ? 'whitespace-pre-wrap bg-primary text-primary-fg' : 'prose-sc border border-border bg-surface')}>
          {mine ? (
            m.content
          ) : (
            <Markdown
              skipHtml
              components={{
                a: ({ href, children }) =>
                  href?.startsWith('/') ? (
                    <Link to={href}>{children}</Link>
                  ) : (
                    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
                      {children}
                    </a>
                  ),
              }}
            >
              {withLessonLinks(m.content) || (streaming ? '…' : '')}
            </Markdown>
          )}
          {streaming && <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" aria-hidden />}
        </div>
        {mine && onAnalyze && m.content.length >= 10 && (
          <button onClick={onAnalyze} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary-soft">
            <ScanSearch className="size-3.5" aria-hidden /> Enviar este texto para análise
          </button>
        )}
      </div>
    </li>
  );
}

export default function Assistant() {
  const location = useLocation();
  const navigate = useNavigate();
  const status = useApi<{ available: boolean; engine: string | null }>('/assistant/status');
  const [messages, setMessages] = useState<Msg[]>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? '[]');
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState<string>((location.state as { prefill?: string } | null)?.prefill ?? '');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController>(undefined);
  const listEnd = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    sessionStorage.setItem(KEY, JSON.stringify(messages.slice(-30)));
    listEnd.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  useEffect(() => {
    if ((location.state as { prefill?: string } | null)?.prefill) {
      const el = inputRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }
    return () => abort.current?.abort();
  }, [location.state]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || streaming) return;
    setError(null);
    setInput('');
    const history: Msg[] = [...messages, { role: 'user', content: content.slice(0, 4000) }];
    setMessages([...history, { role: 'assistant', content: '' }]);
    setStreaming(true);
    const c = new AbortController();
    abort.current = c;
    let got = '';
    try {
      await streamSSE(
        '/assistant/chat',
        { messages: history.filter((m) => m.content.trim()).slice(-16) },
        (ev, data) => {
          if (ev === 'delta') {
            got += (data as { text: string }).text;
            setMessages([...history, { role: 'assistant', content: got }]);
          } else if (ev === 'error') {
            setError((data as { message: string }).message);
          }
        },
        c.signal,
      );
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError(e instanceof ApiError ? e.message : 'Não foi possível falar com o assistente.');
    } finally {
      setStreaming(false);
      // não deixa bolha vazia se não chegou nada
      if (!got) setMessages(history);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send(input);
  };

  if (status.loading) return <Spinner />;
  const unavailable = status.data && !status.data.available;

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <PageHeader
        title="Assistente de segurança"
        icon={<MessageCircle className="size-6" />}
        description="Pergunte qualquer coisa sobre golpes, senhas, privacidade e segurança digital. As respostas são educativas: o assistente não acessa links nem verifica sites por conta própria."
        actions={
          messages.length > 0 && (
            <Button
              variant="outline"
              onClick={() => {
                abort.current?.abort();
                setMessages([]);
                setError(null);
              }}
            >
              <RotateCcw className="size-4" aria-hidden /> Nova conversa
            </Button>
          )
        }
      />

      {unavailable && (
        <Alert tone="warn" title="Assistente indisponível" className="mb-4">
          O servidor ainda não tem uma IA configurada. Enquanto isso, a <Link to="/biblioteca" className="underline">biblioteca</Link> e a{' '}
          <Link to="/analisar" className="underline">análise técnica</Link> continuam funcionando.
        </Alert>
      )}

      <Card className="flex flex-1 flex-col">
        <div className="flex-1 p-4 sm:p-6" aria-live="polite" aria-busy={streaming}>
          {messages.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-6 text-center">
              <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary" aria-hidden>
                <Bot className="size-7" />
              </div>
              <p className="max-w-md text-muted">Olá! Sou o assistente do SecureCheck. Como posso ajudar? Experimente uma destas perguntas:</p>
              <ul className="grid w-full max-w-2xl gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <li key={s}>
                    <button
                      className="h-full w-full rounded-xl border border-border p-3 text-left text-sm hover:border-primary hover:bg-primary-soft disabled:opacity-50"
                      onClick={() => send(s)}
                      disabled={Boolean(unavailable)}
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <ul className="flex flex-col gap-4">
              {messages.map((m, i) => (
                <Message
                  key={i}
                  m={m}
                  streaming={streaming && i === messages.length - 1 && m.role === 'assistant'}
                  onAnalyze={m.role === 'user' ? () => navigate('/analisar?tipo=texto', { state: { text: m.content } }) : undefined}
                />
              ))}
            </ul>
          )}
          <div ref={listEnd} />
        </div>

        {error && (
          <div className="px-4 pb-2">
            <Alert tone="error">{error}</Alert>
          </div>
        )}

        <form onSubmit={submit} className="flex items-end gap-2 border-t border-border p-3 sm:p-4">
          <label htmlFor="chat-input" className="sr-only">
            Sua mensagem
          </label>
          <Textarea
            id="chat-input"
            ref={inputRef}
            rows={2}
            maxLength={4000}
            className="min-h-12 flex-1 resize-none"
            placeholder={unavailable ? 'Assistente indisponível no momento' : 'Escreva sua pergunta… (Enter envia, Shift+Enter quebra linha)'}
            value={input}
            disabled={Boolean(unavailable)}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
          />
          {streaming ? (
            <Button type="button" variant="outline" size="icon" aria-label="Parar resposta" onClick={() => abort.current?.abort()}>
              <Square className="size-5" />
            </Button>
          ) : (
            <Button type="submit" size="icon" aria-label="Enviar mensagem" disabled={!input.trim() || Boolean(unavailable)}>
              <Send className="size-5" />
            </Button>
          )}
        </form>
      </Card>
      <p className="mt-2 text-center text-xs text-muted">O assistente pode errar. Para decisões importantes, confirme pelos canais oficiais. Não compartilhe senhas ou códigos aqui.</p>
    </div>
  );
}
