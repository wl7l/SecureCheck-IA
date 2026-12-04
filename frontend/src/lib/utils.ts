import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { ContentType, Verdict } from './types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const VERDICT = {
  safe: { label: 'Seguro', emoji: '🟢', long: 'Nenhum indício relevante de ameaça', color: 'text-safe', bg: 'bg-safe-soft', ring: 'ring-safe/40', fill: 'var(--safe)' },
  suspicious: { label: 'Suspeito', emoji: '🟡', long: 'Elementos que exigem atenção', color: 'text-warn', bg: 'bg-warn-soft', ring: 'ring-warn/40', fill: 'var(--warn)' },
  high_risk: { label: 'Alto risco', emoji: '🔴', long: 'Fortes indícios de golpe ou ameaça', color: 'text-danger', bg: 'bg-danger-soft', ring: 'ring-danger/40', fill: 'var(--danger)' },
} satisfies Record<Verdict, unknown>;

export const CONTENT_TYPE: Record<ContentType, string> = { text: 'Texto', file: 'Arquivo', image: 'Imagem', link: 'Link' };

export const THREAT_LABEL: Record<string, string> = {
  phishing: 'Phishing',
  golpe_financeiro: 'Golpe financeiro',
  falsa_promocao: 'Falsa promoção',
  engenharia_social: 'Engenharia social',
  roubo_de_dados: 'Roubo de dados',
  link_perigoso: 'Link perigoso',
  falsa_cobranca: 'Falsa cobrança',
  falsa_notificacao: 'Falsa notificação',
  urgencia_suspeita: 'Urgência suspeita',
  roubo_de_codigo_ou_senha: 'Roubo de código/senha',
  malware: 'Malware',
  perfil_falso: 'Perfil falso',
};

export const DIFFICULTY: Record<string, string> = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado', facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };

export const fmtDateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

export function relative(iso: string) {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'agora mesmo';
  if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `há ${Math.floor(diff / 3600)} h`;
  if (diff < 86400 * 7) return `há ${Math.floor(diff / 86400)} dia(s)`;
  return fmtDate(iso);
}

export function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}
