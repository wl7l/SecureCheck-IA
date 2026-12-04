import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { motion } from 'framer-motion';
import {
  AlertOctagon, ArrowRight, Bot, CheckCircle2, ChevronDown, CircleAlert, Download, FileSearch, Globe, Lightbulb, ListChecks, MessageCircle, ShieldAlert, ShieldCheck, ShieldX, TriangleAlert,
} from 'lucide-react';
import type { Analysis, Evidence, LinkCheck, Verdict } from '@/lib/types';
import { CONTENT_TYPE, THREAT_LABEL, VERDICT, cn, fmtDateTime } from '@/lib/utils';
import { download } from '@/lib/api';
import { usePrefs } from '@/context/PreferencesContext';
import { Badge, Card, CardContent, CardHeader, CardTitle } from './ui/primitives';
import { Button } from './ui/button';

const ICON: Record<Verdict, typeof ShieldCheck> = { safe: ShieldCheck, suspicious: ShieldAlert, high_risk: ShieldX };

/** Medidor semicircular do nível de risco (0–100). */
export function RiskGauge({ score, verdict, size = 200 }: { score: number; verdict: Verdict; size?: number }) {
  const { prefs } = usePrefs();
  const r = 80;
  const len = Math.PI * r;
  const v = VERDICT[verdict];
  return (
    <figure className="flex flex-col items-center" aria-label={`Nível de risco estimado: ${score} de 100 (${v.label})`}>
      <svg viewBox="0 0 200 116" width={size} height={size * 0.58} aria-hidden>
        <defs>
          <linearGradient id="riskScale" x1="0" x2="1">
            <stop offset="0" stopColor="var(--safe)" />
            <stop offset="0.45" stopColor="var(--warn)" />
            <stop offset="1" stopColor="var(--danger)" />
          </linearGradient>
        </defs>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--surface-2)" strokeWidth="16" strokeLinecap="round" />
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="url(#riskScale)" strokeWidth="16" strokeLinecap="round" opacity="0.25" />
        <motion.path
          d="M20 100 A80 80 0 0 1 180 100"
          fill="none"
          stroke={v.fill}
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={len}
          initial={{ strokeDashoffset: prefs.reduceMotion ? len * (1 - score / 100) : len }}
          animate={{ strokeDashoffset: len * (1 - score / 100) }}
          transition={{ duration: 1.1, ease: 'easeOut' }}
        />
        <text x="100" y="90" textAnchor="middle" fontSize="38" fontWeight="800" fill="var(--fg)">
          {score}%
        </text>
        <text x="100" y="110" textAnchor="middle" fontSize="11" fill="var(--muted)">
          risco estimado
        </text>
      </svg>
    </figure>
  );
}

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const v = VERDICT[verdict];
  const Icon = ICON[verdict];
  return (
    <Badge tone={verdict === 'safe' ? 'safe' : verdict === 'suspicious' ? 'warn' : 'danger'} className={className}>
      <Icon className="size-3.5" aria-hidden /> {v.label}
    </Badge>
  );
}

function Section({ icon, title, children, tone = 'neutral' }: { icon: ReactNode; title: string; children: ReactNode; tone?: 'neutral' | 'danger' | 'warn' | 'safe' | 'primary' }) {
  const c = { neutral: 'text-fg', danger: 'text-danger', warn: 'text-warn', safe: 'text-safe', primary: 'text-primary' }[tone];
  return (
    <Card>
      <CardHeader className="flex-row items-center gap-2 pb-2">
        <span className={c} aria-hidden>
          {icon}
        </span>
        <CardTitle as="h3" className="text-base">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function List({ items, marker }: { items: string[]; marker: ReactNode }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
          <span className="mt-0.5 shrink-0" aria-hidden>
            {marker}
          </span>
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

const EVIDENCE_LABEL: Record<Evidence['source'], string> = { ia: 'Inteligência artificial', inspecao: 'Inspeção técnica', reputacao: 'Serviço de reputação', rede: 'Verificação de rede' };
const CHECK_STYLE: Record<LinkCheck['status'], { cls: string; label: string; Icon: typeof CheckCircle2 }> = {
  ok: { cls: 'text-safe', label: 'OK', Icon: CheckCircle2 },
  warn: { cls: 'text-warn', label: 'Atenção', Icon: TriangleAlert },
  bad: { cls: 'text-danger', label: 'Risco', Icon: AlertOctagon },
  info: { cls: 'text-muted', label: 'Informação', Icon: CircleAlert },
};

export function LinkChecks({ checks }: { checks: LinkCheck[] }) {
  return (
    <ul className="divide-y divide-border">
      {checks.map((c, i) => {
        const s = CHECK_STYLE[c.status];
        return (
          <li key={i} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <s.Icon className={cn('mt-0.5 size-5 shrink-0', s.cls)} aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {c.label} <span className="sr-only">— {s.label}</span>
              </p>
              <p className="break-words text-sm text-muted">{c.detail}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ResultView({ analysis, onAskAssistant }: { analysis: Analysis; onAskAssistant?: () => void }) {
  const r = analysis.result;
  const v = VERDICT[r.verdict];
  const Icon = ICON[r.verdict];
  const [techOpen, setTechOpen] = useState(false);
  const [dl, setDl] = useState(false);

  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      {/* Veredito */}
      <Card className={cn('overflow-hidden ring-2', v.ring)}>
        <div className={cn('flex flex-col items-center gap-6 p-6 md:flex-row md:items-center', v.bg)}>
          <RiskGauge score={r.riskScore} verdict={r.verdict} />
          <div className="flex-1 text-center md:text-left">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">Classificação</p>
            <h2 className={cn('mt-1 flex items-center justify-center gap-2 text-3xl font-extrabold md:justify-start', v.color)}>
              <Icon className="size-8" aria-hidden /> {v.label}
            </h2>
            <p className="mt-2 text-lg font-medium leading-snug">{r.summary}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 md:justify-start">
              <Badge>{CONTENT_TYPE[analysis.contentType]}</Badge>
              {r.threatTypes.map((t) => (
                <Badge key={t} tone="primary">
                  {THREAT_LABEL[t] ?? t}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-xs text-muted">
          <span>
            {fmtDateTime(analysis.createdAt)} • Motor: {r.engine}
            {!r.aiUsed && !/sem IA/i.test(r.engine) && ' (sem IA: só verificação técnica)'}
          </span>
          <div className="flex flex-wrap gap-2">
            {onAskAssistant && (
              <Button size="sm" variant="outline" onClick={onAskAssistant}>
                <MessageCircle className="size-4" aria-hidden /> Tirar dúvidas
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              loading={dl}
              onClick={async () => {
                setDl(true);
                try {
                  await download(`/analyses/${analysis.id}/report.pdf`, 'relatorio-securecheck.pdf');
                } finally {
                  setDl(false);
                }
              }}
            >
              <Download className="size-4" aria-hidden /> Relatório PDF
            </Button>
          </div>
        </div>
      </Card>

      <p className="text-xs text-muted">
        O percentual é uma <strong>estimativa de risco</strong> feita a partir dos sinais encontrados — não é uma probabilidade estatística nem uma garantia.
      </p>

      <Section icon={<Lightbulb className="size-5" />} title="Explicação" tone="primary">
        <p className="whitespace-pre-line text-sm leading-relaxed">{r.explanation}</p>
      </Section>

      <div className="grid gap-4 md:grid-cols-2">
        {r.suspiciousElements.length > 0 && (
          <Section icon={<TriangleAlert className="size-5" />} title="Elementos suspeitos" tone="warn">
            <List items={r.suspiciousElements} marker={<TriangleAlert className="size-4 text-warn" />} />
          </Section>
        )}
        {r.consequences.length > 0 && (
          <Section icon={<AlertOctagon className="size-5" />} title="Possíveis consequências" tone="danger">
            <List items={r.consequences} marker={<span className="text-danger">•</span>} />
          </Section>
        )}
        <Section icon={<ListChecks className="size-5" />} title="Como agir agora" tone="safe">
          <ol className="flex flex-col gap-2">
            {r.actions.map((t, i) => (
              <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-safe-soft text-xs font-bold text-safe" aria-hidden>
                  {i + 1}
                </span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </Section>
        {r.recommendations.length > 0 && (
          <Section icon={<ShieldCheck className="size-5" />} title="Recomendações de segurança" tone="primary">
            <List items={r.recommendations} marker={<CheckCircle2 className="size-4 text-primary" />} />
          </Section>
        )}
      </div>

      {r.link && (
        <Section icon={<Globe className="size-5" />} title="Verificações do link">
          <dl className="mb-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Domínio principal</dt>
              <dd className="break-all font-semibold">{r.link.registrableDomain ?? r.link.hostUnicode}</dd>
            </div>
            <div>
              <dt className="text-muted">Destino {r.link.redirects.length > 1 ? 'final' : ''}</dt>
              <dd className="break-all font-mono text-xs">{r.link.finalUrl}</dd>
            </div>
          </dl>
          <LinkChecks checks={r.link.checks} />
        </Section>
      )}

      {r.evidence.length > 0 && (
        <Section icon={<FileSearch className="size-5" />} title="Evidências encontradas">
          <ul className="flex flex-col gap-2">
            {r.evidence.map((e, i) => (
              <li key={i} className="rounded-xl border border-border bg-surface-2 p-3 text-sm">
                <span className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted">
                  {e.source === 'ia' ? <Bot className="size-3.5" aria-hidden /> : <FileSearch className="size-3.5" aria-hidden />}
                  {EVIDENCE_LABEL[e.source]}
                </span>
                <span className="break-words">{e.detail}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Card>
        <button
          className="flex w-full items-center justify-between gap-2 rounded-2xl p-5 text-left text-sm font-semibold"
          aria-expanded={techOpen}
          onClick={() => setTechOpen((o) => !o)}
        >
          Detalhes técnicos e limitações da análise
          <ChevronDown className={cn('size-5 transition-transform', techOpen && 'rotate-180')} aria-hidden />
        </button>
        {techOpen && (
          <CardContent className="flex flex-col gap-4 text-sm">
            <div>
              <p className="font-semibold">Tipo identificado</p>
              <p className="text-muted">{r.technical.realType}</p>
            </div>
            {r.extraction && (
              <div>
                <p className="font-semibold">Extração de conteúdo</p>
                <p className="text-muted">
                  Método: {r.extraction.method} • {r.extraction.chars} caracteres{r.extraction.note ? ` • ${r.extraction.note}` : ''}
                </p>
              </div>
            )}
            {r.technical.facts.length > 0 && (
              <div>
                <p className="font-semibold">Fatos observados</p>
                <List items={r.technical.facts} marker="•" />
              </div>
            )}
            {r.technical.goodSigns.length > 0 && (
              <div>
                <p className="font-semibold">Sinais positivos</p>
                <List items={r.technical.goodSigns} marker={<CheckCircle2 className="size-4 text-safe" />} />
              </div>
            )}
            <p className="text-muted">Pontuação da inspeção local: {r.technical.localScore}/100</p>
            <div>
              <p className="font-semibold">Limitações</p>
              <List items={r.limitations} marker="•" />
            </div>
          </CardContent>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button asChild variant="secondary">
          <Link to="/analisar">
            Nova análise <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
        <Button asChild variant="ghost">
          <Link to="/historico">Ver histórico</Link>
        </Button>
      </div>
    </div>
  );
}
