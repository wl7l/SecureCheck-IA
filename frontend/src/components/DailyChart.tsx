import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import type { NameType, ValueType } from "recharts/types/component/DefaultTooltipContent";
import { ShieldAlert, ShieldCheck, ShieldX, Table2, BarChart3 } from 'lucide-react';
import { Button } from './ui/button';

/**
 * Tons do gráfico validados para daltonismo (scripts do skill de dataviz) nos temas claro e escuro.
 * Identidade nunca só por cor: legenda com ícone + rótulo, tooltip e visão em tabela.
 */
const SERIES = [
  { key: 'safe', label: 'Seguro', color: '#0f9f8a', Icon: ShieldCheck },
  { key: 'suspicious', label: 'Suspeito', color: '#c48f04', Icon: ShieldAlert },
  { key: 'highRisk', label: 'Alto risco', color: '#e5484d', Icon: ShieldX },
] as const;

export interface DailyPoint {
  date: string;
  safe: number;
  suspicious: number;
  highRisk: number;
}

const dayLabel = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });

function Tip({ active, payload, label }: TooltipContentProps<ValueType, NameType>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as DailyPoint;
  return (
    <div className="rounded-xl border border-border bg-surface p-3 text-sm shadow-lg">
      <p className="mb-1 font-semibold">{new Date(label + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })}</p>
      {[...SERIES].reverse().map((s) => (
        <p key={s.key} className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
          <span className="text-muted">{s.label}</span>
          <span className="ml-auto pl-4 font-semibold tabular-nums">{p[s.key]}</span>
        </p>
      ))}
    </div>
  );
}

export function DailyChart({ data }: { data: DailyPoint[] }) {
  const [table, setTable] = useState(false);
  const total = data.reduce((n, d) => n + d.safe + d.suspicious + d.highRisk, 0);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Legenda">
          {SERIES.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />
              <s.Icon className="size-4 text-muted" aria-hidden />
              {s.label}
            </li>
          ))}
        </ul>
        <Button variant="ghost" size="sm" onClick={() => setTable((t) => !t)} aria-pressed={table}>
          {table ? <BarChart3 className="size-4" aria-hidden /> : <Table2 className="size-4" aria-hidden />}
          {table ? 'Ver gráfico' : 'Ver tabela'}
        </Button>
      </div>
      {table ? (
        <div className="max-h-72 overflow-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">Análises por dia nos últimos 14 dias</caption>
            <thead className="sticky top-0 bg-surface-2 text-left">
              <tr>
                <th className="px-3 py-2">Dia</th>
                {SERIES.map((s) => (
                  <th key={s.key} className="px-3 py-2 text-right">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.date} className="border-t border-border">
                  <td className="px-3 py-1.5">{dayLabel(d.date)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums">
                      {d[s.key]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="h-64" role="img" aria-label={`Gráfico de análises por dia nos últimos 14 dias: ${total} no total. Use "Ver tabela" para os valores.`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -20 }} barCategoryGap="22%">
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="0" />
              <XAxis dataKey="date" tickFormatter={dayLabel} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={12} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
              <Tooltip content={Tip} cursor={{ fill: 'var(--surface-2)' }} />
              {SERIES.map((s, i) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  stackId="v"
                  fill={s.color}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  radius={i === SERIES.length - 1 ? [4, 4, 0, 0] : 0}
                  maxBarSize={28}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
