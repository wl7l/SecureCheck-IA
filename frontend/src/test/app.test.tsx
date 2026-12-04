import { describe, expect, it, vi, afterEach } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ReactNode } from 'react';
import { PreferencesProvider, applyPrefs, DEFAULT_PREFS } from '@/context/PreferencesContext';
import { ResultView } from '@/components/ResultView';
import { LessonBlocks } from '@/components/LessonBlocks';
import { api, ApiError } from '@/lib/api';
import { passwordStrength } from '@/lib/password';
import type { Analysis } from '@/lib/types';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function mockFetch(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => handler(String(input), init));
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function Providers({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter>
      <PreferencesProvider>{children}</PreferencesProvider>
    </MemoryRouter>
  );
}

const sample: Analysis = {
  id: '00000000-0000-0000-0000-000000000001',
  contentType: 'text',
  verdict: 'high_risk',
  riskScore: 88,
  title: 'Mensagem sobre CPF',
  summary: 'Pedido de código com urgência: tentativa de golpe.',
  engine: 'Inspeção local',
  createdAt: new Date().toISOString(),
  inputMeta: {},
  result: {
    verdict: 'high_risk',
    riskScore: 88,
    summary: 'Pedido de código com urgência: tentativa de golpe.',
    explanation: 'A mensagem pressiona e pede um código.',
    suspiciousElements: ['Pede código de verificação'],
    consequences: ['Clonagem do WhatsApp'],
    actions: ['Não envie o código'],
    recommendations: ['Ative a verificação em duas etapas'],
    evidence: [{ source: 'inspecao', detail: 'Termo "código" encontrado' }],
    threatTypes: ['roubo_de_codigo_ou_senha'],
    limitations: ['Nenhuma ferramenta consegue garantir que um conteúdo é 100% seguro.'],
    engine: 'Inspeção local',
    aiUsed: false,
    technical: { realType: 'Texto', facts: [], flags: [], goodSigns: [], localScore: 80 },
  },
};

describe('cliente da API', () => {
  it('envia o cabeçalho anti-CSRF e JSON', async () => {
    const f = mockFetch(() => json({ ok: true }));
    await api('/analyses/text', { body: { text: 'mensagem' } });
    const init = f.mock.calls[0][1]!;
    expect(f.mock.calls[0][0]).toBe('/api/analyses/text');
    expect((init.headers as Record<string, string>)['X-Requested-With']).toBe('SecureCheck');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
  });

  it('converte erros da API em ApiError com a mensagem do servidor', async () => {
    mockFetch(() => json({ error: { code: 'X', message: 'Texto muito curto.' } }, 400));
    await expect(api('/analyses/text', { body: {} })).rejects.toMatchObject({ status: 400, message: 'Texto muito curto.' });
  });

  it('mensagem amigável quando não há conexão', async () => {
    mockFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    const e = (await api('/x').catch((x: unknown) => x)) as ApiError;
    expect(e).toBeInstanceOf(ApiError);
    expect(e.message).toMatch(/Sem conexão/);
  });
});

describe('lições', () => {
  it('força de senha', () => {
    expect(passwordStrength('123').tone).toBe('danger');
    expect(passwordStrength('Uma frase longa 2026!').tone).toBe('safe');
  });
});

describe('preferências de acessibilidade', () => {
  it('aplica tema, contraste e tamanho da fonte no documento', () => {
    applyPrefs({ ...DEFAULT_PREFS, theme: 'dark', highContrast: true, fontScale: 1.25 });
    const root = document.documentElement;
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('high-contrast')).toBe(true);
    expect(root.style.fontSize).toBe('125%');
    applyPrefs(DEFAULT_PREFS);
  });


  it('sem conta: preferências deste navegador são copiadas para o servidor', async () => {
    localStorage.setItem('securecheck:prefs', JSON.stringify({ ...DEFAULT_PREFS, easyMode: true }));
    const calls: { url: string; method?: string; body?: string }[] = [];
    mockFetch((url, init) => {
      calls.push({ url, method: init?.method, body: init?.body as string | undefined });
      return url === '/api/me' && !init?.method ? json({ visitor: null, retentionDays: 180 }) : json({ ok: true });
    });
    render(
      <Providers>
        <p>ok</p>
      </Providers>,
    );
    await waitFor(() => expect(calls.some((c) => c.method === 'PUT')).toBe(true));
    const put = calls.find((c) => c.method === 'PUT')!;
    expect(put.url).toBe('/api/me/preferences');
    expect(JSON.parse(put.body!).easyMode).toBe(true);
    localStorage.clear();
  });
});

describe('ResultView', () => {
  it('mostra classificação, risco, explicação e o aviso de que não é garantia', async () => {
    mockFetch(() => json({ visitor: null, retentionDays: 180 }));
    render(
      <Providers>
        <ResultView analysis={sample} />
      </Providers>,
    );
    expect(screen.getByRole('heading', { name: /Alto risco/ })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nível de risco estimado: 88 de 100/)).toBeInTheDocument();
    expect(screen.getByText('A mensagem pressiona e pede um código.')).toBeInTheDocument();
    expect(screen.getByText(/não é uma probabilidade estatística/)).toBeInTheDocument();
    expect(screen.getByText('Não envie o código')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Detalhes técnicos/ }));
    expect(screen.getByText(/100% seguro/)).toBeInTheDocument();
  });
});

describe('LessonBlocks', () => {
  it('exercício de SMS dá retorno e bloqueia nova resposta', async () => {
    render(<LessonBlocks blocks={[{ type: 'sms', sender: 'BANCO', message: 'Clique no link', answer: 'golpe', explanation: 'Bancos não mandam links.' }]} />);
    await userEvent.click(screen.getByRole('button', { name: /É golpe/ }));
    expect(screen.getByText(/Isso mesmo!/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Parece seguro/ })).toBeDisabled();
  });

  it('quiz da lição marca a correta', async () => {
    render(<LessonBlocks blocks={[{ type: 'quiz', question: 'Qual?', options: ['A1', 'B1', 'C1'], correct: 1, explanation: 'Porque sim.' }]} />);
    await userEvent.click(screen.getByLabelText('A1'));
    expect(screen.getByText(/Não foi dessa vez/)).toBeInTheDocument();
    expect(screen.getByText(/Porque sim\./)).toBeInTheDocument();
  });
});
