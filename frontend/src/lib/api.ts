/**
 * Cliente da API. Sempre na mesma origem (/api): em desenvolvimento via proxy do Vite,
 * em produção via proxy do Netlify — assim o cookie de sessão httpOnly funciona sem CORS.
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public fields?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

const BASE = '/api';

async function parse(res: Response) {
  const ct = res.headers.get('content-type') ?? '';
  const body = ct.includes('application/json') ? await res.json().catch(() => null) : null;
  if (!res.ok) {
    const e = body?.error;
    const msg =
      e?.message ??
      (res.status === 413 ? 'Arquivo grande demais.' : res.status === 429 ? 'Muitas requisições. Aguarde um pouco.' : res.status >= 500 ? 'O servidor está indisponível. Tente novamente.' : 'Não foi possível concluir.');
    throw new ApiError(res.status, msg, e?.code, e?.fields);
  }
  return body;
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Requested-With': 'SecureCheck' };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  let res: Response;
  try {
    res = await fetch(BASE + path, { method: opts.method ?? (body ? 'POST' : 'GET'), headers, body, credentials: 'same-origin', signal: opts.signal });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError(0, 'Sem conexão com o servidor. Verifique sua internet.');
  }
  return parse(res) as Promise<T>;
}

/** Baixa um arquivo (PDF/CSV/JSON) gerado pela API. */
export async function download(path: string, fallbackName: string) {
  const res = await fetch(BASE + path, { credentials: 'same-origin', headers: { 'X-Requested-With': 'SecureCheck' } });
  if (!res.ok) await parse(res);
  const blob = await res.blob();
  const name = res.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1] ?? fallbackName;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Lê um stream SSE vindo de POST (o EventSource nativo só faz GET). */
export async function streamSSE(path: string, body: unknown, onEvent: (event: string, data: unknown) => void, signal?: AbortSignal) {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'SecureCheck' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    signal,
  });
  if (!res.ok || !res.body) await parse(res);
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    let i: number;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      const ev = chunk.match(/^event: (.+)$/m)?.[1] ?? 'message';
      const data = chunk.match(/^data: (.+)$/m)?.[1];
      if (data) onEvent(ev, JSON.parse(data));
    }
  }
}
