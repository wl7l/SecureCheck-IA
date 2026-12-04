/**
 * Notícias e alertas de segurança a partir de feeds RSS/Atom públicos de fontes reconhecidas.
 * Cada item mostra a fonte e a data de publicação originais. Cache em memória de 1 hora.
 */
import { XMLParser } from 'fast-xml-parser';

export interface FeedSource {
  id: string;
  name: string;
  url: string;
  site: string;
  lang: 'pt' | 'en';
  kind: 'oficial' | 'pesquisa' | 'imprensa';
}

export const SOURCES: FeedSource[] = [
  { id: 'certbr', name: 'CERT.br', url: 'https://cert.br/rss/certbr-rss.xml', site: 'https://cert.br/', lang: 'pt', kind: 'oficial' },
  { id: 'cisa', name: 'CISA (EUA) — alertas', url: 'https://www.cisa.gov/cybersecurity-advisories/all.xml', site: 'https://www.cisa.gov/', lang: 'en', kind: 'oficial' },
  { id: 'welivesecurity', name: 'WeLiveSecurity (ESET) — Brasil', url: 'https://www.welivesecurity.com/pt/rss/feed/', site: 'https://www.welivesecurity.com/pt/', lang: 'pt', kind: 'pesquisa' },
  { id: 'cisoadvisor', name: 'CISO Advisor', url: 'https://www.cisoadvisor.com.br/feed/', site: 'https://www.cisoadvisor.com.br/', lang: 'pt', kind: 'imprensa' },
  { id: 'canaltech', name: 'Canaltech — Segurança', url: 'https://canaltech.com.br/rss/seguranca/', site: 'https://canaltech.com.br/seguranca/', lang: 'pt', kind: 'imprensa' },
  { id: 'bleeping', name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', site: 'https://www.bleepingcomputer.com/', lang: 'en', kind: 'imprensa' },
  { id: 'thehackernews', name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', site: 'https://thehackernews.com/', lang: 'en', kind: 'imprensa' },
];

export interface FeedItem {
  id: string;
  title: string;
  link: string;
  summary: string;
  publishedAt: string | null;
  source: string;
  sourceId: string;
  lang: 'pt' | 'en';
  kind: FeedSource['kind'];
  tags: string[];
}

const TAGS: [string, RegExp][] = [
  ['Phishing', /phishing|e-?mail falso|smishing|isca/i],
  ['Golpe financeiro', /golpe|fraude|scam|pix|boleto|banc[oá]rio|fraud/i],
  ['Ransomware', /ransomware|sequestro de dados/i],
  ['Vazamento de dados', /vazamento|vazad|data breach|breach|leak|exposed/i],
  ['Malware', /malware|trojan|spyware|infostealer|stealer|botnet|v[ií]rus/i],
  ['Vulnerabilidade', /vulnerab|cve-|zero-?day|patch|falha cr[ií]tica|exploit/i],
  ['Engenharia social', /engenharia social|social engineering|deepfake|impersonat|falso/i],
  ['Celular', /android|iphone|ios|whatsapp|celular|smartphone|app /i],
];

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', textNodeName: '#text', processEntities: true });

const text = (v: unknown): string => {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return text(v[0]);
  if (typeof v === 'object') return text((v as Record<string, unknown>)['#text'] ?? '');
  return '';
};

/** Remove HTML e entidades: o frontend só exibe texto puro (sem risco de XSS vindo do feed). */
export const stripHtml = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_m, d) => String.fromCharCode(Number(d)))
    .replace(/&(amp|lt|gt|quot|#39);/g, (m) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[m] ?? m)
    .replace(/\s+/g, ' ')
    .trim();

const safeLink = (s: string) => {
  try {
    const u = new URL(s.trim());
    return ['http:', 'https:'].includes(u.protocol) ? u.toString() : '';
  } catch {
    return '';
  }
};

export function parseFeed(xml: string, src: FeedSource): FeedItem[] {
  const doc = parser.parse(xml);
  const rssItems = doc?.rss?.channel?.item;
  const atomItems = doc?.feed?.entry;
  const raw: Record<string, unknown>[] = [rssItems, atomItems].flatMap((x) => (x ? (Array.isArray(x) ? x : [x]) : []));
  return raw.slice(0, 30).flatMap((it) => {
    const title = stripHtml(text(it.title));
    let link = text(it.link);
    if (!link && it.link && typeof it.link === 'object') {
      const links = Array.isArray(it.link) ? it.link : [it.link];
      link = String((links.find((l: Record<string, string>) => !l['@rel'] || l['@rel'] === 'alternate') as Record<string, string> | undefined)?.['@href'] ?? '');
    }
    const url = safeLink(link);
    if (!title || !url) return [];
    const date = text(it.pubDate) || text(it.published) || text(it.updated) || text(it['dc:date']);
    const d = date ? new Date(date) : null;
    const summary = stripHtml(text(it.description) || text(it.summary) || text(it['content:encoded']));
    const blob = `${title} ${summary}`;
    return [
      {
        id: `${src.id}:${url}`,
        title: title.slice(0, 220),
        link: url,
        summary: summary.length > 300 ? summary.slice(0, 297).replace(/\s+\S*$/, '') + '…' : summary,
        publishedAt: d && !Number.isNaN(d.getTime()) ? d.toISOString() : null,
        source: src.name,
        sourceId: src.id,
        lang: src.lang,
        kind: src.kind,
        tags: TAGS.filter(([, re]) => re.test(blob)).map(([t]) => t).slice(0, 3),
      },
    ];
  });
}

interface Cache {
  at: number;
  items: FeedItem[];
  status: { id: string; name: string; ok: boolean; count: number; fetchedAt: string; error?: string }[];
}
let cache: Cache | null = null;
let inflight: Promise<Cache> | null = null;
const TTL = 60 * 60 * 1000;

async function fetchAll(): Promise<Cache> {
  const results = await Promise.all(
    SOURCES.map(async (src) => {
      try {
        const r = await fetch(src.url, { signal: AbortSignal.timeout(10_000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; SecureCheck-FeedReader/2.0)', accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' } });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const xml = await r.text();
        if (xml.length > 5_000_000) throw new Error('feed grande demais');
        const items = parseFeed(xml, src);
        return { src, items, ok: true as const };
      } catch (e) {
        return { src, items: [] as FeedItem[], ok: false as const, error: (e as Error).message };
      }
    }),
  );
  const now = new Date().toISOString();
  const items = results
    .flatMap((r) => r.items)
    .sort((a, b) => (b.publishedAt ?? '').localeCompare(a.publishedAt ?? ''));
  return {
    at: Date.now(),
    items,
    status: results.map((r) => ({ id: r.src.id, name: r.src.name, ok: r.ok, count: r.items.length, fetchedAt: now, error: r.ok ? undefined : r.error })),
  };
}

export async function getFeeds(): Promise<Cache> {
  if (cache && Date.now() - cache.at < TTL) return cache;
  if (!inflight) {
    inflight = fetchAll()
      .then((c) => {
        // se todas as fontes falharem, mantém o cache antigo (melhor do que tela vazia)
        if (c.items.length || !cache) cache = c;
        return cache!;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return cache && !cache.items.length ? inflight : cache ?? inflight;
}
