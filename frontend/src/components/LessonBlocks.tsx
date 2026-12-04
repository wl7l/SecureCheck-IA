/** Renderiza os blocos dos materiais de estudo, incluindo os exercícios interativos. */
import { useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lightbulb, Lock, Smartphone, XCircle } from 'lucide-react';
import type { Block } from '@/lib/types';
import { cn } from '@/lib/utils';
import { passwordStrength } from '@/lib/password';
import { Button } from './ui/button';
import { Input, Progress } from './ui/primitives';

function Feedback({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={cn('mt-3 flex gap-2 rounded-xl border p-3 text-sm', ok ? 'border-safe/30 bg-safe-soft' : 'border-danger/30 bg-danger-soft')} role="status">
      {ok ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-safe" aria-hidden /> : <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />}
      <p>
        <strong>{ok ? 'Isso mesmo! ' : 'Não foi dessa vez. '}</strong>
        {text}
      </p>
    </div>
  );
}

function Choice<T extends string>({ options, answer, explanation, label }: { options: { value: T; label: string }[]; answer: T; explanation: string; label: string }) {
  const [picked, setPicked] = useState<T | null>(null);
  return (
    <div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
        {options.map((o) => (
          <Button
            key={o.value}
            variant={picked === o.value ? (o.value === answer ? 'primary' : 'danger') : 'outline'}
            onClick={() => setPicked(o.value)}
            disabled={picked !== null}
            aria-pressed={picked === o.value}
          >
            {o.label}
          </Button>
        ))}
      </div>
      {picked && <Feedback ok={picked === answer} text={explanation} />}
    </div>
  );
}

function QuizBlock({ b }: { b: Extract<Block, { type: 'quiz' }> }) {
  const [picked, setPicked] = useState<number | null>(null);
  const name = useId();
  return (
    <fieldset className="rounded-2xl border border-border bg-surface p-4">
      <legend className="px-1 text-sm font-bold text-primary">Teste rápido</legend>
      <p className="mb-3 font-semibold">{b.question}</p>
      <div className="flex flex-col gap-2">
        {b.options.map((o, i) => {
          const state = picked === null ? 'idle' : i === b.correct ? 'right' : i === picked ? 'wrong' : 'idle';
          return (
            <label
              key={i}
              className={cn(
                'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm',
                state === 'right' && 'border-safe bg-safe-soft',
                state === 'wrong' && 'border-danger bg-danger-soft',
                state === 'idle' && 'border-border hover:bg-surface-2',
                picked !== null && 'cursor-default',
              )}
            >
              <input type="radio" name={name} className="size-4 accent-[var(--primary)]" disabled={picked !== null} checked={picked === i} onChange={() => setPicked(i)} />
              {o}
            </label>
          );
        })}
      </div>
      {picked !== null && <Feedback ok={picked === b.correct} text={b.explanation} />}
    </fieldset>
  );
}

function PasswordTester() {
  const [pw, setPw] = useState('');
  const id = useId();
  const s = passwordStrength(pw);
  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <label htmlFor={id} className="mb-2 flex items-center gap-2 font-semibold">
        <Lock className="size-4 text-primary" aria-hidden /> Teste a força de uma senha de exemplo
      </label>
      <Input id={id} type="text" autoComplete="off" spellCheck={false} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Digite uma senha de exemplo (não use a sua real)" />
      {pw && (
        <div className="mt-3">
          <Progress value={(s.score / 5) * 100} tone={s.tone} label="Força da senha de exemplo" />
          <p className="mt-1 text-sm">
            Força: <strong>{s.label}</strong> {pw.length < 12 && '• Dica: frases longas (12+ caracteres) são mais fortes e fáceis de lembrar.'}
          </p>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">Nada do que você digita aqui sai do seu aparelho.</p>
    </div>
  );
}

export function LessonBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="flex flex-col gap-5 text-[1.05rem] leading-relaxed">
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'h':
            return (
              <h2 key={i} className="mt-3 text-xl font-extrabold">
                {b.text}
              </h2>
            );
          case 'p':
            return <p key={i}>{b.text}</p>;
          case 'dica':
            return (
              <aside key={i} className="flex gap-3 rounded-2xl border border-primary/25 bg-primary-soft p-4" data-hc-border>
                <Lightbulb className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <p>
                  <strong>Dica: </strong>
                  {b.text}
                </p>
              </aside>
            );
          case 'alerta':
            return (
              <aside key={i} className="flex gap-3 rounded-2xl border border-danger/25 bg-danger-soft p-4" data-hc-border>
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
                <p>
                  <strong>Sinal de alerta: </strong>
                  {b.text}
                </p>
              </aside>
            );
          case 'img':
            return (
              <figure key={i} className="overflow-hidden rounded-2xl border border-border">
                <img src={`/lessons/${b.src}`} alt={b.caption || 'Ilustração do material'} loading="lazy" className="w-full object-cover" />
                {b.caption && <figcaption className="bg-surface-2 px-4 py-2 text-sm text-muted">{b.caption}</figcaption>}
              </figure>
            );
          case 'imgs':
            return (
              <div key={i} className="grid gap-3 sm:grid-cols-2">
                {b.srcs.map((s) => (
                  <img key={s} src={`/lessons/${s}`} alt="Ilustração do material" loading="lazy" className="w-full rounded-2xl border border-border object-cover" />
                ))}
              </div>
            );
          case 'lista':
            return (
              <ul key={i} className="flex list-disc flex-col gap-1.5 pl-6">
                {b.items.map((t, k) => (
                  <li key={k}>{t}</li>
                ))}
              </ul>
            );
          case 'passos':
            return (
              <ol key={i} className="flex flex-col gap-2">
                {b.items.map((t, k) => (
                  <li key={k} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-fg" aria-hidden>
                      {k + 1}
                    </span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            );
          case 'check':
            return (
              <ul key={i} className="flex flex-col gap-2">
                {b.items.map((t, k) => (
                  <li key={k} className="flex gap-2.5">
                    <CheckCircle2 className="mt-1 size-5 shrink-0 text-safe" aria-hidden />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            );
          case 'sms':
            return (
              <div key={i} className="rounded-2xl border border-border bg-surface p-4">
                <p className="mb-3 text-sm font-bold text-primary">Exercício: esta mensagem é golpe?</p>
                <div className="mb-3 max-w-sm rounded-2xl bg-surface-2 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted">
                    <Smartphone className="size-3.5" aria-hidden /> {b.sender}
                  </p>
                  <p className="text-sm">{b.message}</p>
                </div>
                <Choice
                  label="Sua resposta"
                  answer={b.answer}
                  explanation={b.explanation}
                  options={[
                    { value: 'golpe', label: '🚩 É golpe' },
                    { value: 'seguro', label: '✅ Parece seguro' },
                  ]}
                />
              </div>
            );
          case 'site':
            return (
              <div key={i} className="rounded-2xl border border-border bg-surface p-4">
                <p className="mb-3 text-sm font-bold text-primary">Exercício: você confiaria neste endereço?</p>
                <p className="mb-3 break-all rounded-xl bg-surface-2 px-3 py-2 font-mono text-sm">{b.url}</p>
                <Choice
                  label="Sua resposta"
                  answer={b.answer}
                  explanation={b.explanation}
                  options={[
                    { value: 'golpe', label: '🚩 Falso' },
                    { value: 'seguro', label: '✅ Verdadeiro' },
                  ]}
                />
              </div>
            );
          case 'mito':
            return (
              <div key={i} className="rounded-2xl border border-border bg-surface p-4">
                <p className="mb-2 text-sm font-bold text-primary">Mito ou verdade?</p>
                <p className="mb-3 font-semibold">“{b.statement}”</p>
                <Choice
                  label="Mito ou verdade"
                  answer={b.answer}
                  explanation={b.explanation}
                  options={[
                    { value: 'mito', label: 'Mito' },
                    { value: 'verdade', label: 'Verdade' },
                  ]}
                />
              </div>
            );
          case 'quiz':
            return <QuizBlock key={i} b={b} />;
          case 'senha':
            return <PasswordTester key={i} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
