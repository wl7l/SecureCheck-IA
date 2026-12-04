import { useCallback, useState } from 'react';
import { ApiError } from '@/lib/api';

type Phase = 'idle' | 'running' | 'finishing' | 'done' | 'error';

/**
 * Controla uma operação demorada com a animação de etapas:
 * idle → running → (resposta chegou) finishing → done   |   → error
 */
export function useRunner<T>() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const run = useCallback(async (fn: () => Promise<T>) => {
    setPhase('running');
    setError(null);
    setResult(null);
    try {
      const r = await fn();
      setResult(r);
      setPhase('finishing');
      return r;
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'Erro inesperado. Tente novamente.'));
      setPhase('error');
      return null;
    }
  }, []);

  const finish = useCallback(() => setPhase('done'), []);
  const reset = useCallback(() => {
    setPhase('idle');
    setResult(null);
    setError(null);
  }, []);

  return { phase, result, error, run, finish, reset, busy: phase === 'running' || phase === 'finishing' };
}
