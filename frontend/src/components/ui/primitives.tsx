/** Componentes básicos no estilo shadcn/ui, ligados aos tokens do tema. */
import { forwardRef, useId, type HTMLAttributes, type InputHTMLAttributes, type LabelHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Card({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('card min-w-0 rounded-2xl border border-border bg-surface shadow-card', className)} {...p} />;
}
export function CardHeader({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...p} />;
}
export function CardTitle({ className, as: As = 'h2', ...p }: HTMLAttributes<HTMLHeadingElement> & { as?: 'h2' | 'h3' }) {
  return <As className={cn('text-lg font-bold leading-tight', className)} {...p} />;
}
export function CardDescription({ className, ...p }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-sm text-muted', className)} {...p} />;
}
export function CardContent({ className, ...p }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('p-5 pt-2', className)} {...p} />;
}

const field = 'w-full rounded-xl border border-border bg-surface px-3.5 text-base text-fg placeholder:text-muted/80 focus-visible:border-primary disabled:opacity-60';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} className={cn(field, 'min-h-11 py-2', className)} {...p} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn(field, 'min-h-32 py-3 leading-relaxed', className)} {...p} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => (
  <select ref={ref} className={cn(field, 'min-h-11 py-2 pr-8', className)} {...p} />
));
Select.displayName = 'Select';

export function Label({ className, ...p }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-sm font-semibold', className)} {...p} />;
}

/** Campo com rótulo, dica e mensagem de erro ligados por aria-describedby. */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }) => ReactNode }) {
  const id = useId();
  const desc = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children({ id, 'aria-describedby': desc, 'aria-invalid': error ? true : undefined })}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="text-sm font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function Badge({ className, tone = 'neutral', ...p }: HTMLAttributes<HTMLSpanElement> & { tone?: 'neutral' | 'primary' | 'safe' | 'warn' | 'danger' }) {
  const tones = {
    neutral: 'bg-surface-2 text-fg border-border',
    primary: 'bg-primary-soft text-primary border-primary/20',
    safe: 'bg-safe-soft text-safe border-safe/25',
    warn: 'bg-warn-soft text-warn border-warn/25',
    danger: 'bg-danger-soft text-danger border-danger/25',
  };
  return <span className={cn('inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)} {...p} />;
}

export function Progress({ value, className, label, tone = 'primary' }: { value: number; className?: string; label: string; tone?: 'primary' | 'safe' | 'warn' | 'danger' }) {
  const bar = { primary: 'bg-primary', safe: 'bg-safe', warn: 'bg-warn', danger: 'bg-danger' }[tone];
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className={cn('h-2.5 w-full overflow-hidden rounded-full bg-surface-2', className)} role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-700', bar)} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-xl bg-surface-2', className)} aria-hidden />;
}

export function Spinner({ label = 'Carregando…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex items-center justify-center gap-2 py-10 text-muted', className)} role="status">
      <Loader2 className="size-5 animate-spin" aria-hidden />
      <span>{label}</span>
    </div>
  );
}

export function Alert({ tone = 'info', title, children, className }: { tone?: 'info' | 'success' | 'warn' | 'error'; title?: string; children?: ReactNode; className?: string }) {
  const map = {
    info: { Icon: Info, cls: 'border-primary/30 bg-primary-soft text-fg', ic: 'text-primary' },
    success: { Icon: CheckCircle2, cls: 'border-safe/30 bg-safe-soft text-fg', ic: 'text-safe' },
    warn: { Icon: AlertTriangle, cls: 'border-warn/30 bg-warn-soft text-fg', ic: 'text-warn' },
    error: { Icon: XCircle, cls: 'border-danger/30 bg-danger-soft text-fg', ic: 'text-danger' },
  }[tone];
  return (
    <div className={cn('flex gap-3 rounded-xl border p-4 text-sm', map.cls, className)} role={tone === 'error' ? 'alert' : 'status'} data-hc-border>
      <map.Icon className={cn('mt-0.5 size-5 shrink-0', map.ic)} aria-hidden />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-fg/90">{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary" aria-hidden>
        {icon}
      </div>
      <h3 className="text-base font-bold">{title}</h3>
      {children && <p className="max-w-md text-sm text-muted">{children}</p>}
      {action}
    </div>
  );
}
