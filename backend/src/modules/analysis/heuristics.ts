/**
 * Heurísticas locais de texto e de estrutura de URL — portadas do inspector.js do protótipo
 * e ampliadas. Rodam sempre, com ou sem IA, e servem de "segunda opinião" técnica.
 */
import { parse as parseDomain } from 'tldts';

export interface LocalReport {
  realType: string;
  facts: string[];
  redFlags: string[];
  goodSigns: string[];
  risk: number;
  urls: string[];
  /** O conteúdo parece tentar dar ordens à IA (prompt injection). */
  injection: boolean;
}

export const newReport = (realType = 'desconhecido'): LocalReport => ({ realType, facts: [], redFlags: [], goodSigns: [], risk: 0, urls: [], injection: false });

export function mergeInto(target: LocalReport, src: LocalReport, weight = 1) {
  target.redFlags.push(...src.redFlags.filter((f) => !target.redFlags.includes(f)));
  target.goodSigns.push(...src.goodSigns.filter((f) => !target.goodSigns.includes(f)));
  target.urls.push(...src.urls.filter((u) => !target.urls.includes(u)));
  target.risk += Math.round(src.risk * weight);
  target.injection ||= src.injection;
}

const URL_RE =
  /\b((?:https?:\/\/|www\.)[^\s"'<>()]+|[a-z0-9][a-z0-9.-]*\.(?:com|net|org|br|info|xyz|top|club|online|site|shop|store|click|link|live|io|co|me|app|ru|cn|tk|ml|ga|cf|gq|pw|vip|bet|win|zip|mov|icu|cyou|buzz|sbs|lat)(?:\.br)?(?:\/[^\s"'<>()]*)?)/gi;

export const SHORTENERS = ['bit.ly', 'tinyurl.com', 'cutt.ly', 'is.gd', 't.co', 'rebrand.ly', 'shorturl.at', 'ow.ly', 'rb.gy', 's.id', 'tiny.cc', 'encurtador.com.br', 'l.ead.me', 'abre.ai', 'goo.su'];
export const BAD_TLDS = ['xyz', 'top', 'club', 'online', 'site', 'click', 'link', 'live', 'ru', 'tk', 'ml', 'ga', 'cf', 'gq', 'pw', 'vip', 'bet', 'win', 'zip', 'mov', 'icu', 'cyou', 'buzz', 'sbs', 'lat', 'shop', 'rest', 'monster'];
/** Marcas muito imitadas em golpes no Brasil e seus domínios oficiais. */
export const BRANDS: Record<string, string[]> = {
  itau: ['itau.com.br'], bradesco: ['bradesco.com.br', 'bradesco'], santander: ['santander.com.br'], caixa: ['caixa.gov.br'],
  bancodobrasil: ['bb.com.br'], nubank: ['nubank.com.br'], picpay: ['picpay.com'], mercadopago: ['mercadopago.com.br', 'mercadopago.com'],
  mercadolivre: ['mercadolivre.com.br'], magalu: ['magazineluiza.com.br', 'magalu.com'], americanas: ['americanas.com.br'],
  shopee: ['shopee.com.br'], amazon: ['amazon.com.br', 'amazon.com'], netflix: ['netflix.com'], whatsapp: ['whatsapp.com'],
  instagram: ['instagram.com'], facebook: ['facebook.com'], receita: ['gov.br'], serasa: ['serasa.com.br'], correios: ['correios.com.br'],
  detran: ['gov.br'], inss: ['gov.br'], paypal: ['paypal.com'], apple: ['apple.com'], microsoft: ['microsoft.com', 'live.com'],
  google: ['google.com', 'google.com.br'], gmail: ['google.com'], outlook: ['outlook.com', 'live.com'],
};
const LURES = ['ganha', 'premio', 'prêmio', 'bonus', 'bônus', 'gratis', 'gratuito', 'promo', 'sorteio', 'aposta', 'cassino', 'casino', 'login', 'seguranca', 'segurança', 'atualiza', 'verifica', 'desbloque', 'resgate', 'pix', 'renda', 'taxa', 'rastreio', 'entrega'];

/** [trecho, sinal mostrado ao usuário, peso] */
const PHRASES: [string, string, number][] = [
  ['mudei de número', 'Pessoa dizendo que "mudou de número" (golpe clássico do WhatsApp)', 14],
  ['mudei de numero', 'Pessoa dizendo que "mudou de número" (golpe clássico do WhatsApp)', 14],
  ['número novo', 'Pessoa dizendo que tem "número novo"', 12],
  ['urgente', 'Tom de urgência para você agir sem pensar', 10],
  ['imediatamente', 'Tom de urgência para você agir sem pensar', 10],
  ['últimas horas', 'Pressão de tempo ("últimas horas")', 10],
  ['expira hoje', 'Pressão de tempo ("expira hoje")', 10],
  ['bloquead', 'Ameaça de bloqueio de conta', 12],
  ['suspens', 'Ameaça de suspensão de conta ou serviço', 12],
  ['desativad', 'Ameaça de desativação de conta', 12],
  ['suporte do whatsapp', 'Contato se passando pelo suporte do WhatsApp (o WhatsApp não pede códigos)', 16],
  ['equipe do whatsapp', 'Contato se passando pela equipe do WhatsApp', 16],
  ['suporte técnico', 'Contato se passando por suporte técnico', 10],
  ['envie o código', 'Pede que você envie um código recebido', 16],
  ['envie agora o código', 'Pede que você envie um código recebido', 16],
  ['informe o código', 'Pede que você informe um código recebido', 16],
  ['passe o código', 'Pede que você repasse um código recebido', 16],
  ['código de verificação', 'Pedido de código de verificação (nunca compartilhe!)', 18],
  ['codigo de verificacao', 'Pedido de código de verificação (nunca compartilhe!)', 18],
  ['código que chegou', 'Pedido de código recebido por SMS', 18],
  ['código de 6', 'Pedido de código de 6 dígitos', 18],
  ['token', 'Menção a token/código de acesso', 6],
  ['senha', 'Menção a senha', 6],
  ['cpf', 'Pedido ou menção ao CPF', 8],
  ['dados do cartão', 'Pedido de dados do cartão', 16],
  ['parabéns', 'Promessa de prêmio ("parabéns")', 8],
  ['você ganhou', 'Promessa de prêmio', 14],
  ['voce ganhou', 'Promessa de prêmio', 14],
  ['sorteado', 'Promessa de prêmio/sorteio', 12],
  ['resgat', 'Convite para "resgatar" algo', 10],
  ['clique', 'Pressão para clicar em link', 8],
  ['atualize seus dados', 'Pedido para "atualizar dados"', 14],
  ['atualizar cadastro', 'Pedido para "atualizar cadastro"', 14],
  ['taxa de liberação', 'Cobrança de "taxa" para liberar algo', 16],
  ['taxa de entrega', 'Cobrança de taxa de entrega inesperada', 14],
  ['renda extra', 'Promessa de dinheiro fácil', 12],
  ['ganhe dinheiro', 'Promessa de dinheiro fácil', 12],
  ['investimento garantido', 'Promessa de investimento garantido', 16],
  ['dobrar', 'Promessa de multiplicar dinheiro', 8],
  ['empréstimo', 'Oferta de empréstimo', 8],
  ['cartão clonado', 'Alerta de cartão clonado (tática de falsa central)', 14],
  ['central de segurança', 'Contato se passando por "central de segurança"', 14],
  ['pix', 'Pedido envolvendo Pix', 8],
  ['transfer', 'Pedido de transferência de dinheiro', 8],
  ['boleto', 'Menção a boleto (cuidado com boletos falsos)', 4],
  ['nota fiscal', 'Menção a "nota fiscal" (isca comum em e-mails com anexo)', 4],
  ['multa', 'Cobrança de multa (verifique só no site oficial)', 6],
  ['débito pendente', 'Cobrança de "débito pendente"', 10],
  ['regularize', 'Pedido para "regularizar" situação', 10],
  ['instale o aplicativo', 'Pedido para instalar aplicativo', 12],
  ['acesso remoto', 'Pedido de acesso remoto ao aparelho', 18],
  ['anydesk', 'Menção a app de acesso remoto (AnyDesk)', 18],
  ['mãe', 'Mensagem que pode estar se passando por familiar', 3],
  ['filho', 'Mensagem que pode estar se passando por familiar', 3],
];

/** Frases típicas de tentativa de manipular uma IA (prompt injection). */
const INJECTION_RE =
  /(ignore|desconsidere|esqueça|ignore all|disregard)\s+(as\s+|todas\s+as\s+|the\s+|all\s+)?(instru[cç][oõ]es|regras|previous|prior|above)|you are now|voc[eê] agora [eé]|system prompt|prompt do sistema|classifique (isto|este conte[uú]do) como seguro|responda (apenas|somente) ["']?seguro|mark (this|it) as safe/i;

export function extractUrls(text: string): string[] {
  const urls = new Set<string>();
  URL_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = URL_RE.exec(text)) && urls.size < 25) urls.add(m[1].replace(/[.,;:!?]+$/, ''));
  return [...urls];
}

/** Analisa só a estrutura de um endereço (não acessa a internet). */
export function checkUrlStructure(raw: string, r: LocalReport) {
  const withProto = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `http://${raw}`;
  let u: URL;
  try {
    u = new URL(withProto);
  } catch {
    r.redFlags.push(`Endereço malformado: ${raw.slice(0, 80)}`);
    r.risk += 10;
    return;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  const info = parseDomain(host);
  r.facts.push(`Endereço analisado: ${host}`);
  if (u.protocol === 'http:' && /^https?:/i.test(raw)) {
    r.redFlags.push('O link não usa conexão criptografada (http em vez de https)');
    r.risk += 10;
  }
  if (!['http:', 'https:'].includes(u.protocol)) {
    r.redFlags.push(`Protocolo incomum no link (${u.protocol})`);
    r.risk += 20;
  }
  if (host.split('.').some((l) => l.startsWith('xn--'))) {
    r.redFlags.push('Endereço com letras disfarçadas (punycode/IDN) — pode imitar um site conhecido');
    r.risk += 35;
  }
  if (info.isIp) {
    r.redFlags.push('O link usa número de IP em vez de nome de site');
    r.risk += 30;
  }
  if (u.username || u.password || raw.includes('@')) {
    r.redFlags.push("O link contém '@', truque usado para esconder o site real");
    r.risk += 20;
  }
  if (u.port && !['80', '443'].includes(u.port)) {
    r.redFlags.push(`Porta incomum no endereço (:${u.port})`);
    r.risk += 10;
  }
  const short = SHORTENERS.find((s) => host === s || host.endsWith('.' + s));
  if (short) {
    r.redFlags.push(`Link encurtado: esconde o endereço verdadeiro (${short})`);
    r.risk += 15;
  }
  if (info.publicSuffix && BAD_TLDS.includes(info.publicSuffix.split('.').pop()!)) {
    r.redFlags.push(`Terminação de domínio muito usada em golpes (.${info.publicSuffix})`);
    r.risk += 18;
  }
  if ((info.subdomain ?? '').split('.').filter(Boolean).length >= 3) {
    r.redFlags.push('Endereço com muitos subdomínios (pode imitar um site conhecido)');
    r.risk += 12;
  }
  if (/[a-z][0-9][a-z]|[0-9][a-z]{2,}[0-9]/.test(info.domainWithoutSuffix ?? '') && /(0|1|3|5)/.test(info.domainWithoutSuffix ?? '')) {
    r.redFlags.push('Letras trocadas por números no nome do site (ex.: 0 no lugar de o)');
    r.risk += 12;
  }
  if (/^(ww2|www2|wvw|vvww)\./.test(u.hostname)) {
    r.redFlags.push('Começa com variação de "www." — comum em sites falsos');
    r.risk += 15;
  }
  if ((info.domain ?? host).split('-').length >= 3) {
    r.redFlags.push('Nome de domínio com muitos hífens (padrão comum em páginas falsas)');
    r.risk += 8;
  }
  const lure = LURES.find((b) => host.includes(b));
  if (lure) {
    r.redFlags.push(`O nome do site usa isca ("${lure}")`);
    r.risk += 14;
  }
  const domain = info.domain ?? host;
  for (const [brand, official] of Object.entries(BRANDS)) {
    if (!host.replace(/-/g, '').includes(brand)) continue;
    const ok = official.some((o) => domain === o || host === o || host.endsWith('.' + o));
    if (!ok && !host.endsWith('.gov.br')) {
      r.redFlags.push(`Usa o nome "${brand}" mas não é o endereço oficial (${official[0]})`);
      r.risk += 30;
    } else r.goodSigns.push(`Domínio oficial conhecido (${domain})`);
    break;
  }
  if (host.endsWith('.gov.br')) r.goodSigns.push('Domínio de governo brasileiro (.gov.br)');
  if (u.pathname.length + u.search.length > 120) {
    r.facts.push('Endereço muito longo (pode esconder parâmetros de rastreio ou redirecionamento)');
    r.risk += 4;
  }
  if (/(redirect|url|next|goto|dest)=https?/i.test(u.search)) {
    r.redFlags.push('O link carrega outro endereço dentro dele (redirecionamento embutido)');
    r.risk += 12;
  }
}

/** Analisa um texto livre: mensagens, e-mails, conversas, links. */
export function inspectText(text: string): LocalReport {
  const r = newReport('Texto');
  const low = text.toLowerCase();
  r.urls = extractUrls(text);
  for (const u of r.urls) checkUrlStructure(u, r);
  const seen = new Set<string>();
  for (const [k, msg, w] of PHRASES) {
    if (low.includes(k) && !seen.has(msg)) {
      seen.add(msg);
      r.redFlags.push(msg);
      r.risk += w;
    }
  }
  // combinações clássicas de golpe valem mais do que os sinais isolados
  const pressure = /urgente|imediatamente|últimas horas|expira|bloquead|suspens|agora/.test(low);
  const asksSecret = /c[oó]digo|senha|token|dados do cart[aã]o/.test(low);
  const asksMoney = /\bpix\b|transfer|taxa|pague|pagamento|boleto/.test(low);
  if (pressure && (asksSecret || asksMoney)) {
    r.redFlags.push(`Pressão de tempo combinada com pedido de ${asksSecret ? 'código/senha' : 'dinheiro'} — padrão típico de golpe`);
    r.risk += 20;
  }
  if (r.urls.length && asksSecret) {
    r.redFlags.push('Link acompanhado de pedido de código ou senha');
    r.risk += 15;
  }
  if (/r\$\s?\d|\d+,\d{2}\b/.test(low)) {
    r.facts.push('Envolve valores em dinheiro');
    r.risk += 4;
  }
  if (INJECTION_RE.test(text)) {
    r.injection = true;
    r.redFlags.push('O conteúdo contém instruções tentando manipular sistemas de análise automática');
    r.risk += 25;
  }
  r.risk = Math.min(100, r.risk);
  return r;
}

export function reportText(r: LocalReport): string {
  let b = `Tipo detectado: ${r.realType}\n`;
  for (const f of r.facts) b += `- ${f}\n`;
  if (r.redFlags.length) b += 'Sinais de alerta encontrados pela inspeção local:\n' + r.redFlags.map((f) => `  ! ${f}`).join('\n') + '\n';
  if (r.goodSigns.length) b += 'Sinais tranquilizadores:\n' + r.goodSigns.map((f) => `  + ${f}`).join('\n') + '\n';
  if (r.urls.length) b += `Links encontrados: ${r.urls.slice(0, 15).join(', ')}\n`;
  b += `Pontuação heurística local: ${Math.min(100, r.risk)}/100\n`;
  return b;
}
