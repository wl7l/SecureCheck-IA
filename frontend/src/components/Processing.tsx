import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2 } from 'lucide-react';
import { AppIcon } from './Logo';
import { Card } from './ui/primitives';
import { cn } from '@/lib/utils';

export const STEPS = ['Recebendo conteúdo', 'Extraindo informações', 'Analisando possíveis ameaças', 'Gerando relatório', 'Finalizando análise'];

/**
 * Etapas visuais da análise. Avança no ritmo esperado e fica na etapa
 * "Analisando possíveis ameaças" até o servidor responder (não finge terminar antes).
 */
export function Processing({ done = false, onFinished }: { done?: boolean; onFinished?: () => void }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    // enquanto espera o servidor: 0 → 1 → 2 (e para em "Analisando possíveis ameaças")
    // quando a resposta chega: 3 → 4 → concluído, e só então mostra o resultado
    const plan = done
      ? [
          [0, 3],
          [350, 4],
          [700, 5],
        ]
      : [
          [500, 1],
          [1300, 2],
        ];
    const timers = plan.map(([ms, s]) => setTimeout(() => setStep((cur) => Math.max(cur, s)), ms));
    const fin = done && onFinished ? setTimeout(onFinished, 950) : undefined;
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(fin);
    };
  }, [done, onFinished]);

  return (
    <Card className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 p-8" role="status" aria-live="polite" aria-label="Análise em andamento">
      <div className="relative grid size-24 place-items-center">
        <motion.span className="absolute inset-0 rounded-full bg-primary/15" animate={{ scale: [1, 1.35, 1], opacity: [0.7, 0, 0.7] }} transition={{ duration: 1.8, repeat: Infinity }} />
        <motion.span className="absolute inset-3 rounded-full border-4 border-primary/20 border-t-primary" animate={{ rotate: 360 }} transition={{ duration: 1.2, repeat: Infinity, ease: 'linear' }} />
        <AppIcon className="relative size-11" />
      </div>
      <ol className="flex w-full flex-col gap-2.5">
        {STEPS.map((label, i) => {
          const state = i < step ? 'done' : i === step ? 'active' : 'todo';
          return (
            <li key={label} className={cn('flex items-center gap-3 text-sm', state === 'todo' && 'text-muted')}>
              <span
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full border-2',
                  state === 'done' && 'border-safe bg-safe text-white',
                  state === 'active' && 'border-primary text-primary',
                  state === 'todo' && 'border-border',
                )}
                aria-hidden
              >
                {state === 'done' ? <Check className="size-4" /> : state === 'active' ? <Loader2 className="size-4 animate-spin" /> : i + 1}
              </span>
              <span className={cn(state === 'active' && 'font-semibold')}>
                {label}
                <span className="sr-only">{state === 'done' ? ' — concluído' : state === 'active' ? ' — em andamento' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="text-center text-xs text-muted">Nenhum arquivo é executado. O conteúdo é analisado em memória e não fica armazenado.</p>
    </Card>
  );
}
