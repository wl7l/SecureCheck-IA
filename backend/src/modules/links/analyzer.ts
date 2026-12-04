/**
 * Detector de links: estrutura, domínio, encurtadores, redirecionamentos (só cabeçalhos),
 * certificado TLS, idade do domínio (RDAP) e serviços de reputação (quando configurados).
 *
 * Isolamento: a página NUNCA é renderizada nem tem o corpo baixado/executado. Só fazemos
 * requisições HEAD (ou GET encerrado logo após os cabeçalhos), a IPs públicos, portas 80/443,
 * com tempo limite curto e no máximo 5 saltos.
 */
import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import { domainToUnicode } from 'node:url';
import { parse as parseDomain } from 'tldts';
import { env } from '../../config/env.js';
import { checkUrlStructure, newReport, SHORTENERS, type LocalReport } from '../analysis/heuristics.js';
import { BlockedHostError, guardedLookup, resolvePublic } from './netguard.js';

export type CheckStatus = 'ok' | 'warn' | 'bad' | 'info';
export interface LinkCheck {
  label: string;
  status: CheckStatus;
  detail: string;
}
export interface ReputationResult {
  service: string;
  status: 'listed' | 'clean' | 'not_configured' | 'error';
  detail: string;
}
export interface LinkReport {
  input: string;
  normalized: string;
  host: string;
  hostUnicode: string;
  registrableDomain: string | null;
  isShortener: boolean;
  networkChecks: boolean;
  redirects: { url: string; status: number }[];
  finalUrl: string;
  addresses: string[];
  tls: { valid: boolean; issuer: string; validFrom: string; validTo: string; daysLeft: number; protocol: string | null; error?: string } | null;
  domainAge: { created: string | null; days: number | null; registrar: string | null; source: string } | null;
  reputation: ReputationResult[];
  checks: LinkCheck[];
}

const UA = 'SecureCheck-LinkInspector/2.0 (+verificacao-de-seguranca)';

export function normalizeUrl(raw: string): URL {
  const t = raw.trim();
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`;
  const u = new URL(withProto);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Apenas links http(s) podem ser verificados.');
  if (u.port && !['80', '443'].includes(u.port)) throw new Error('Por segurança, só verificamos links nas portas padrão (80/443).');
  u.hash = '';
  return u;
}

/** Uma requisição só de cabeçalhos. */
function headOnce(u: URL, method: 'HEAD' | 'GET'): Promise<{ status: number; location?: string }> {
  return new Promise((resolve, reject) => {
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(
      u,
      { method, lookup: guardedLookup, timeout: 5000, headers: { 'user-agent': UA, accept: '*/*' }, rejectUnauthorized: false },
      (res) => {
        resolve({ status: res.statusCode ?? 0, location: res.headers.location });
        res.destroy(); // não baixa o corpo
        req.destroy();
      },
    );
    req.on('timeout', () => req.destroy(new Error('tempo esgotado')));
    req.on('error', reject);
    req.end();
  });
}

/**
 * Segue redirecionamentos salto a salto. Se um salto posterior falhar, devolve o que já foi
 * descoberto (o destino anunciado continua sendo informação útil) junto com o motivo.
 */
async function followRedirects(start: URL) {
  const hops: { url: string; status: number }[] = [];
  let cur = start;
  let stopReason: string | undefined;
  let blocked = false;
  for (let i = 0; i < 6; i++) {
    if (cur.port && !['80', '443'].includes(cur.port)) {
      stopReason = 'redirecionamento para porta não padrão (bloqueado)';
      blocked = true;
      break;
    }
    let r: { status: number; location?: string };
    try {
      r = await headOnce(cur, 'HEAD');
      if (r.status === 405 || r.status === 501 || r.status === 403) r = await headOnce(cur, 'GET');
    } catch (e) {
      if (!hops.length) throw e;
      blocked = e instanceof BlockedHostError;
      stopReason = blocked ? 'o destino aponta para rede interna (bloqueado)' : `o destino não respondeu (${(e as Error).message})`;
      break;
    }
    hops.push({ url: cur.toString(), status: r.status });
    if (r.status >= 300 && r.status < 400 && r.location) {
      const next = new URL(r.location, cur);
      if (!['http:', 'https:'].includes(next.protocol)) {
        stopReason = `redireciona para protocolo incomum (${next.protocol})`;
        break;
      }
      cur = next;
      if (i === 5) stopReason = 'redirecionamentos demais';
      continue;
    }
    break;
  }
  return { hops, final: cur, stopReason, blocked };
}

function certInfo(host: string): Promise<NonNullable<LinkReport['tls']>> {
  return new Promise((resolve, reject) => {
    const sock = tls.connect({ host, port: 443, servername: host, lookup: guardedLookup, rejectUnauthorized: false, timeout: 5000 }, () => {
      const c = sock.getPeerCertificate();
      const validTo = c?.valid_to ? new Date(c.valid_to) : null;
      resolve({
        valid: sock.authorized,
        issuer: [c?.issuer?.O, c?.issuer?.CN].filter(Boolean).join(' / ') || 'desconhecido',
        validFrom: c?.valid_from ? new Date(c.valid_from).toISOString() : '',
        validTo: validTo ? validTo.toISOString() : '',
        daysLeft: validTo ? Math.round((validTo.getTime() - Date.now()) / 86400000) : 0,
        protocol: sock.getProtocol(),
        error: sock.authorized ? undefined : String(sock.authorizationError ?? ''),
      });
      sock.end();
    });
    sock.on('timeout', () => sock.destroy(new Error('tempo esgotado')));
    sock.on('error', reject);
  });
}

async function rdap(domain: string): Promise<LinkReport['domainAge']> {
  const r = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, { signal: AbortSignal.timeout(7000), headers: { accept: 'application/rdap+json', 'user-agent': UA } });
  if (!r.ok) return { created: null, days: null, registrar: null, source: `RDAP (HTTP ${r.status})` };
  const j = (await r.json()) as { events?: { eventAction: string; eventDate: string }[]; entities?: { roles?: string[]; vcardArray?: [string, [string, object, string, string][]] }[] };
  const reg = j.events?.find((e) => e.eventAction === 'registration')?.eventDate ?? null;
  const registrarEnt = j.entities?.find((e) => e.roles?.includes('registrar'));
  const registrar = registrarEnt?.vcardArray?.[1]?.find((v) => v[0] === 'fn')?.[3] ?? null;
  return { created: reg, days: reg ? Math.floor((Date.now() - new Date(reg).getTime()) / 86400000) : null, registrar, source: 'RDAP (registro oficial do domínio)' };
}

async function safeBrowsing(urls: string[]): Promise<ReputationResult> {
  const service = 'Google Safe Browsing';
  if (!env.GOOGLE_SAFE_BROWSING_API_KEY) return { service, status: 'not_configured', detail: 'Não consultado (chave não configurada no servidor).' };
  try {
    const r = await fetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(env.GOOGLE_SAFE_BROWSING_API_KEY)}`, {
      method: 'POST',
      signal: AbortSignal.timeout(7000),
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client: { clientId: 'securecheck', clientVersion: '2.0.0' },
        threatInfo: {
          threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: urls.map((url) => ({ url })),
        },
      }),
    });
    if (!r.ok) return { service, status: 'error', detail: `Falha na consulta (HTTP ${r.status}).` };
    const j = (await r.json()) as { matches?: { threatType: string }[] };
    if (j.matches?.length) return { service, status: 'listed', detail: `Listado como ameaça: ${[...new Set(j.matches.map((m) => m.threatType))].join(', ')}.` };
    return { service, status: 'clean', detail: 'Não consta na lista de ameaças conhecidas (isso não garante segurança).' };
  } catch {
    return { service, status: 'error', detail: 'Serviço indisponível no momento.' };
  }
}

async function urlhausOne(url: string, key: string) {
  const r = await fetch('https://urlhaus-api.abuse.ch/v1/url/', {
    method: 'POST',
    signal: AbortSignal.timeout(7000),
    headers: { 'Auth-Key': key, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ url }),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as { query_status: string; threat?: string; url_status?: string };
}

/**
 * Consulta o URLhaus com o link original E com o destino final dos redirecionamentos:
 * um link listado que hoje redireciona para outro lugar continua sendo um link de malware.
 */
export async function urlhaus(urls: string[]): Promise<ReputationResult> {
  const service = 'URLhaus (abuse.ch)';
  if (!env.URLHAUS_AUTH_KEY) return { service, status: 'not_configured', detail: 'Não consultado (chave não configurada no servidor).' };
  const results = await Promise.allSettled([...new Set(urls)].map((u) => urlhausOne(u, env.URLHAUS_AUTH_KEY!)));
  const hit = results.find((x) => x.status === 'fulfilled' && x.value.query_status === 'ok');
  if (hit && hit.status === 'fulfilled') {
    const j = hit.value;
    return { service, status: 'listed', detail: `Listado como distribuidor de malware (${j.threat ?? 'ameaça'}, status: ${j.url_status ?? '?'}).` };
  }
  if (results.every((x) => x.status === 'rejected')) {
    const e = (results[0] as PromiseRejectedResult).reason as Error;
    return { service, status: 'error', detail: /^HTTP/.test(e?.message ?? '') ? `Falha na consulta (${e.message}).` : 'Serviço indisponível no momento.' };
  }
  return { service, status: 'clean', detail: 'Não consta na base de URLs maliciosas (isso não garante segurança).' };
}

/** Analisa um link e devolve o relatório técnico + o relatório de heurísticas para o motor. */
export async function analyzeLink(raw: string, opts: { network: boolean }): Promise<{ report: LinkReport; local: LocalReport; floor?: number }> {
  const u = normalizeUrl(raw);
  const host = u.hostname.toLowerCase();
  const info = parseDomain(host);
  const local = newReport('Link');
  local.urls.push(u.toString());
  checkUrlStructure(raw.trim(), local);

  const checks: LinkCheck[] = [];
  const isShortener = SHORTENERS.some((s) => host === s || host.endsWith('.' + s));
  const hostUnicode = domainToUnicode(host);
  if (hostUnicode !== host) checks.push({ label: 'Letras especiais no domínio', status: 'bad', detail: `O endereço é exibido como "${hostUnicode}", mas na verdade é "${host}".` });
  checks.push({ label: 'Estrutura do endereço', status: local.redFlags.length ? (local.risk >= 30 ? 'bad' : 'warn') : 'ok', detail: local.redFlags.length ? local.redFlags.join('; ') : 'Nenhum padrão suspeito na estrutura do endereço.' });
  if (isShortener) checks.push({ label: 'Encurtador de link', status: 'warn', detail: 'Links encurtados escondem o destino real.' });

  const report: LinkReport = {
    input: raw.trim().slice(0, 2048),
    normalized: u.toString(),
    host,
    hostUnicode,
    registrableDomain: info.domain ?? null,
    isShortener,
    networkChecks: opts.network,
    redirects: [],
    finalUrl: u.toString(),
    addresses: [],
    tls: null,
    domainAge: null,
    reputation: [],
    checks,
  };

  if (!opts.network) {
    checks.push({ label: 'Verificações de rede', status: 'info', detail: 'Desativadas: só a estrutura do endereço foi analisada.' });
  } else {
    // 1) DNS
    try {
      report.addresses = await resolvePublic(host);
      checks.push({ label: 'Resolução de DNS', status: 'ok', detail: `O domínio responde (${report.addresses.slice(0, 3).join(', ')}).` });
    } catch (e) {
      const blocked = e instanceof BlockedHostError;
      checks.push({ label: 'Resolução de DNS', status: blocked ? 'bad' : 'warn', detail: blocked ? `${(e as Error).message}: por segurança nada foi acessado.` : 'O domínio não respondeu (pode estar fora do ar ou ter sido derrubado).' });
      local.redFlags.push(blocked ? 'O link aponta para uma rede interna/reservada' : 'O domínio não responde no DNS');
      local.risk += blocked ? 30 : 10;
    }

    const reachable = report.addresses.length > 0;
    const [redirRes, tlsRes, ageRes] = await Promise.allSettled([
      reachable ? followRedirects(u) : Promise.reject(new Error('sem DNS')),
      reachable && u.protocol === 'https:' ? certInfo(host) : Promise.reject(new Error(u.protocol === 'https:' ? 'sem DNS' : 'sem https')),
      info.domain && !info.isIp ? rdap(info.domain) : Promise.reject(new Error('sem domínio')),
    ]);

    // 2) Redirecionamentos
    if (redirRes.status === 'fulfilled') {
      report.redirects = redirRes.value.hops;
      report.finalUrl = redirRes.value.final.toString();
      const finalHost = redirRes.value.final.hostname.toLowerCase();
      const { stopReason, blocked } = redirRes.value;
      if (blocked) {
        local.redFlags.push('Um redirecionamento aponta para destino bloqueado');
        local.risk += 30;
      }
      if (report.redirects.length > 1 || redirRes.value.final.toString() !== u.toString()) {
        const crossDomain = parseDomain(finalHost).domain !== info.domain;
        const hops = Math.max(1, report.redirects.length - (stopReason ? 0 : 1));
        checks.push({
          label: 'Redirecionamentos',
          status: blocked ? 'bad' : crossDomain ? 'warn' : 'info',
          detail: `${hops} redirecionamento(s). Destino ${stopReason ? 'anunciado' : 'final'}: ${finalHost}.${stopReason ? ` A verificação parou: ${stopReason}.` : ''}`,
        });
        if (crossDomain) {
          const sub = newReport();
          checkUrlStructure(report.finalUrl, sub);
          local.redFlags.push(`O link leva para outro domínio: ${finalHost}`, ...sub.redFlags.map((f) => `Destino final: ${f}`));
          local.risk += 8 + Math.round(sub.risk * 0.8);
        }
      } else checks.push({ label: 'Redirecionamentos', status: 'ok', detail: 'O link não redireciona para outro endereço.' });
    } else if (reachable) {
      const blocked = redirRes.reason instanceof BlockedHostError;
      checks.push({ label: 'Redirecionamentos', status: blocked ? 'bad' : 'info', detail: blocked ? 'Um redirecionamento apontou para rede interna — bloqueado.' : 'Não foi possível verificar (o site não respondeu a tempo).' });
      if (blocked) local.risk += 30;
    }

    // 3) Certificado
    if (tlsRes.status === 'fulfilled') {
      const t = tlsRes.value;
      report.tls = t;
      if (!t.valid) {
        checks.push({ label: 'Certificado (HTTPS)', status: 'bad', detail: `Certificado inválido ou não confiável (${t.error || 'erro'}).` });
        local.redFlags.push('Certificado de segurança inválido');
        local.risk += 25;
      } else {
        checks.push({ label: 'Certificado (HTTPS)', status: 'info', detail: `Válido, emitido por ${t.issuer}, expira em ${t.daysLeft} dias. Atenção: HTTPS só protege a conexão — golpistas também têm certificado.` });
        if (t.validFrom && Date.now() - new Date(t.validFrom).getTime() < 7 * 86400000) {
          local.facts.push('Certificado emitido há menos de 7 dias');
          local.risk += 5;
        }
      }
    } else if (u.protocol === 'http:') {
      checks.push({ label: 'Certificado (HTTPS)', status: 'warn', detail: 'O link usa http (sem criptografia).' });
    } else if (reachable) {
      checks.push({ label: 'Certificado (HTTPS)', status: 'warn', detail: `Não foi possível verificar o certificado (${(tlsRes.reason as Error).message}). Conexões recusadas podem indicar site instável ou bloqueado.` });
    }

    // 4) Idade do domínio
    if (ageRes.status === 'fulfilled' && ageRes.value) {
      report.domainAge = ageRes.value;
      const d = ageRes.value.days;
      if (d == null) checks.push({ label: 'Idade do domínio', status: 'info', detail: 'Data de registro não informada pelo registro do domínio.' });
      else if (d < 30) {
        checks.push({ label: 'Idade do domínio', status: 'bad', detail: `Domínio registrado há apenas ${d} dia(s) — muito comum em golpes.` });
        local.redFlags.push(`Domínio criado há apenas ${d} dia(s)`);
        local.risk += 25;
      } else if (d < 180) {
        checks.push({ label: 'Idade do domínio', status: 'warn', detail: `Domínio registrado há ${d} dias (recente).` });
        local.redFlags.push(`Domínio relativamente novo (${d} dias)`);
        local.risk += 10;
      } else checks.push({ label: 'Idade do domínio', status: 'ok', detail: `Domínio registrado há ${Math.floor(d / 365)} ano(s) e ${d % 365} dia(s).` });
    } else checks.push({ label: 'Idade do domínio', status: 'info', detail: 'Não foi possível consultar o registro (RDAP).' });
  }

  // 5) Reputação (consulta enviando só a URL; não acessa o site)
  const urls = [...new Set([u.toString(), report.finalUrl])];
  report.reputation = await Promise.all([safeBrowsing(urls), urlhaus(urls)]);
  let floor: number | undefined;
  for (const rep of report.reputation) {
    if (rep.status === 'listed') {
      checks.push({ label: rep.service, status: 'bad', detail: rep.detail });
      local.redFlags.push(`${rep.service}: ${rep.detail}`);
      floor = 90;
    } else checks.push({ label: rep.service, status: rep.status === 'clean' ? 'ok' : 'info', detail: rep.detail });
  }

  local.risk = Math.min(100, local.risk);
  return { report, local, floor };
}

export function linkReportText(r: LinkReport): string {
  return (
    `Relatório do detector de links (verificações feitas pelo SecureCheck):\n` +
    `- Endereço: ${r.normalized}\n- Domínio registrável: ${r.registrableDomain ?? '?'}\n` +
    (r.hostUnicode !== r.host ? `- Exibição Unicode: ${r.hostUnicode}\n` : '') +
    `- Destino final após redirecionamentos: ${r.finalUrl}\n` +
    r.checks.map((c) => `- [${c.status}] ${c.label}: ${c.detail}`).join('\n') +
    '\nObservação: o conteúdo da página NÃO foi baixado; avalie pelo endereço e pelas verificações acima.'
  );
}
