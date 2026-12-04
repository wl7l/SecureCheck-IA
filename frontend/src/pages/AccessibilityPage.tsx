import type { ReactNode } from 'react';
import { Accessibility, Contrast, Keyboard, Minus, Monitor, Moon, MousePointerClick, Plus, RotateCcw, Sparkles, Sun, Type, Wind } from 'lucide-react';
import { PageHeader } from '@/components/Layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/primitives';
import { Switch } from '@/components/ui/radix';
import { usePrefs } from '@/context/PreferencesContext';
import type { Preferences } from '@/lib/types';
import { cn } from '@/lib/utils';

function ToggleRow({ id, icon, title, desc, checked, onChange }: { id: string; icon: ReactNode; title: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <label htmlFor={id} className="flex flex-1 cursor-pointer items-start gap-3">
        <span className="mt-0.5 text-primary" aria-hidden>
          {icon}
        </span>
        <span>
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-muted">{desc}</span>
        </span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

const THEMES: { v: Preferences['theme']; label: string; Icon: typeof Sun }[] = [
  { v: 'light', label: 'Claro', Icon: Sun },
  { v: 'dark', label: 'Escuro', Icon: Moon },
  { v: 'system', label: 'Igual ao sistema', Icon: Monitor },
];

export default function AccessibilityPage() {
  const { prefs, update, reset, syncStatus } = usePrefs();
  const pct = Math.round(prefs.fontScale * 100);

  return (
    <>
      <PageHeader
        title="Central de acessibilidade"
        icon={<Accessibility className="size-6" />}
        description="Ajuste o SecureCheck do seu jeito. As mudanças valem na hora e ficam salvas."
        actions={
          <Button variant="outline" onClick={reset}>
            <RotateCcw className="size-4" aria-hidden /> Restaurar padrão
          </Button>
        }
      />
      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {syncStatus === 'saving'
          ? 'Salvando…'
          : syncStatus === 'error'
            ? 'Preferências salvas neste navegador (não foi possível copiá-las para o servidor agora).'
            : 'Preferências salvas neste navegador. Não é preciso criar conta.'}
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tema</CardTitle>
            <CardDescription>Modo claro, escuro ou automático.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
              {THEMES.map(({ v, label, Icon }) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={prefs.theme === v}
                  onClick={() => update({ theme: v })}
                  className={cn('flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-xl border-2 p-2 text-sm font-semibold', prefs.theme === v ? 'border-primary bg-primary-soft text-primary' : 'border-border hover:bg-surface-2')}
                >
                  <Icon className="size-6" aria-hidden />
                  {label}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Type className="size-5 text-primary" aria-hidden /> Tamanho do texto
            </CardTitle>
            <CardDescription>De 87% a 150% do tamanho normal.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="icon" aria-label="Diminuir texto" disabled={prefs.fontScale <= 0.875} onClick={() => update({ fontScale: prefs.fontScale - 0.125 })}>
                <Minus className="size-5" />
              </Button>
              <input
                type="range"
                min={0.875}
                max={1.5}
                step={0.125}
                value={prefs.fontScale}
                onChange={(e) => update({ fontScale: Number(e.target.value) })}
                className="h-11 flex-1 accent-[var(--primary)]"
                aria-label="Tamanho do texto"
                aria-valuetext={`${pct}%`}
              />
              <Button variant="outline" size="icon" aria-label="Aumentar texto" disabled={prefs.fontScale >= 1.5} onClick={() => update({ fontScale: prefs.fontScale + 0.125 })}>
                <Plus className="size-5" />
              </Button>
              <span className="w-14 text-right font-bold tabular-nums">{pct}%</span>
            </div>
            <p className="mt-3 rounded-xl bg-surface-2 p-3">Exemplo: “Nunca informe códigos recebidos por SMS.”</p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="divide-y divide-border pt-5">
            <ToggleRow
              id="hc"
              icon={<Contrast className="size-5" />}
              title="Alto contraste"
              desc="Cores puras e bordas mais fortes, para enxergar melhor."
              checked={prefs.highContrast}
              onChange={(v) => update({ highContrast: v })}
            />
            <ToggleRow
              id="easy"
              icon={<Sparkles className="size-5" />}
              title="Modo fácil"
              desc="Explicações em linguagem mais simples nas análises, no assistente e nos materiais."
              checked={prefs.easyMode}
              onChange={(v) => update({ easyMode: v })}
            />
            <ToggleRow
              id="motion"
              icon={<Wind className="size-5" />}
              title="Reduzir animações"
              desc="Desliga transições e movimentos da tela."
              checked={prefs.reduceMotion}
              onChange={(v) => update({ reduceMotion: v })}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recursos sempre ativos</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-3 text-sm sm:grid-cols-2">
              <li className="flex gap-2">
                <Keyboard className="size-5 shrink-0 text-primary" aria-hidden /> Navegação completa pelo teclado (Tab, Shift+Tab, Enter, Espaço, Esc) e link “Pular para o conteúdo”.
              </li>
              <li className="flex gap-2">
                <MousePointerClick className="size-5 shrink-0 text-primary" aria-hidden /> Botões e campos com área de toque de pelo menos 44 pixels.
              </li>
              <li className="flex gap-2">
                <Accessibility className="size-5 shrink-0 text-primary" aria-hidden /> Compatível com leitores de tela (NVDA, VoiceOver, TalkBack): rótulos, regiões e avisos dinâmicos.
              </li>
              <li className="flex gap-2">
                <Contrast className="size-5 shrink-0 text-primary" aria-hidden /> Indicador de foco bem visível e classificações sempre com ícone e texto, nunca só por cor.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
