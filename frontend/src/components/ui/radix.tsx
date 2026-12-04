/** Tabs, Dialog e Switch acessíveis (Radix UI) com o visual do SecureCheck. */
import type { ComponentProps, ReactNode } from 'react';
import * as TabsP from '@radix-ui/react-tabs';
import * as DialogP from '@radix-ui/react-dialog';
import * as SwitchP from '@radix-ui/react-switch';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Tabs = TabsP.Root;
export function TabsList({ className, ...p }: ComponentProps<typeof TabsP.List>) {
  return <TabsP.List className={cn('inline-flex flex-wrap gap-1 rounded-2xl border border-border bg-surface-2 p-1', className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: ComponentProps<typeof TabsP.Trigger>) {
  return (
    <TabsP.Trigger
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-muted transition-colors hover:text-fg data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:shadow-sm',
        className,
      )}
      {...p}
    />
  );
}
export const TabsContent = TabsP.Content;

export function Dialog({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: ReactNode }) {
  return (
    <DialogP.Root open={open} onOpenChange={onOpenChange}>
      <DialogP.Portal>
        <DialogP.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <DialogP.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-surface p-6 shadow-2xl">
          <DialogP.Title className="pr-8 text-lg font-bold">{title}</DialogP.Title>
          {description && <DialogP.Description className="mt-1 text-sm text-muted">{description}</DialogP.Description>}
          <div className="mt-4">{children}</div>
          <DialogP.Close className="absolute right-3 top-3 grid size-10 place-items-center rounded-lg text-muted hover:bg-surface-2" aria-label="Fechar">
            <X className="size-5" />
          </DialogP.Close>
        </DialogP.Content>
      </DialogP.Portal>
    </DialogP.Root>
  );
}

export function Switch({ className, ...p }: ComponentProps<typeof SwitchP.Root>) {
  return (
    <SwitchP.Root
      className={cn('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 border-muted/50 bg-surface-2 transition-colors data-[state=checked]:border-primary data-[state=checked]:bg-primary', className)}
      {...p}
    >
      <SwitchP.Thumb className="block size-5 translate-x-0.5 rounded-full bg-muted shadow transition-transform data-[state=checked]:translate-x-[1.375rem] data-[state=checked]:bg-primary-fg" />
    </SwitchP.Root>
  );
}
