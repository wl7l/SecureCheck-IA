/**
 * Inspeção estática de arquivos — portada do inspector.js do protótipo.
 * O arquivo é lido só como bytes, em memória: NUNCA é executado, aberto por outro programa
 * ou gravado em disco.
 */
import crypto from 'node:crypto';
import { inspectText, newReport, mergeInto, checkUrlStructure, type LocalReport } from './heuristics.js';

export const EXEC_EXT = new Set(['exe', 'msi', 'bat', 'cmd', 'com', 'scr', 'pif', 'vbs', 'vbe', 'js', 'jse', 'wsf', 'wsh', 'ps1', 'jar', 'apk', 'xapk', 'dmg', 'pkg', 'app', 'sh', 'run', 'bin', 'lnk', 'hta', 'cpl', 'reg', 'iso', 'img', 'msc', 'dll', 'appx', 'deb', 'rpm', 'command']);
const MACRO_EXT = new Set(['docm', 'xlsm', 'pptm', 'dotm', 'xltm', 'xlam', 'ppsm']);

export type Kind = 'image' | 'pdf' | 'docx' | 'text' | 'office' | 'archive' | 'program' | 'media' | 'other';

export interface FileReport extends LocalReport {
  kind: Kind;
  mime: string;
  sha256: string;
  ext: string;
}

const has = (d: Buffer, off: number, bytes: number[]) => d.length >= off + bytes.length && bytes.every((b, i) => d[off + i] === b);
const str = (d: Buffer, off: number, s: string) => d.length >= off + s.length && d.toString('latin1', off, off + s.length) === s;

/** Descobre o tipo REAL pelo conteúdo (assinatura/"magic bytes"), ignorando a extensão. */
export function signature(d: Buffer): { label: string; mime: string; kind: Kind } {
  if (d.length < 4) return { label: d.length === 0 ? 'arquivo vazio' : 'desconhecido', mime: 'application/octet-stream', kind: 'other' };
  if (has(d, 0, [0x89, 0x50, 0x4e, 0x47])) return { label: 'Imagem PNG', mime: 'image/png', kind: 'image' };
  if (has(d, 0, [0xff, 0xd8, 0xff])) return { label: 'Imagem JPEG', mime: 'image/jpeg', kind: 'image' };
  if (str(d, 0, 'GIF8')) return { label: 'Imagem GIF', mime: 'image/gif', kind: 'image' };
  if (str(d, 0, 'RIFF') && str(d, 8, 'WEBP')) return { label: 'Imagem WEBP', mime: 'image/webp', kind: 'image' };
  if (str(d, 0, 'BM')) return { label: 'Imagem BMP', mime: 'image/bmp', kind: 'image' };
  if (str(d, 4, 'ftyp')) {
    const brand = d.toString('latin1', 8, 12);
    if (/^(hei|mif1|heix)/.test(brand)) return { label: 'Imagem HEIC', mime: 'image/heic', kind: 'media' };
    return { label: 'Vídeo/áudio MP4', mime: 'video/mp4', kind: 'media' };
  }
  if (str(d, 0, 'ID3') || str(d, 0, 'OggS') || (str(d, 0, 'RIFF') && str(d, 8, 'WAVE'))) return { label: 'Áudio', mime: 'audio/mpeg', kind: 'media' };
  if (str(d, 0, '%PDF')) return { label: 'PDF', mime: 'application/pdf', kind: 'pdf' };
  if (has(d, 0, [0x50, 0x4b, 0x03, 0x04]) || has(d, 0, [0x50, 0x4b, 0x05, 0x06])) {
    const inside = d.toString('latin1', 0, Math.min(d.length, 64000));
    if (inside.includes('AndroidManifest.xml') || inside.includes('classes.dex')) return { label: 'Aplicativo Android (APK)', mime: 'application/vnd.android.package-archive', kind: 'program' };
    if (inside.includes('word/')) return { label: 'Documento Word (DOCX)', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', kind: 'docx' };
    if (inside.includes('xl/')) return { label: 'Planilha Excel (XLSX)', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', kind: 'office' };
    if (inside.includes('ppt/')) return { label: 'Apresentação PowerPoint (PPTX)', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', kind: 'office' };
    if (inside.includes('META-INF/MANIFEST.MF')) return { label: 'Programa Java (JAR)', mime: 'application/java-archive', kind: 'program' };
    return { label: 'ZIP compactado', mime: 'application/zip', kind: 'archive' };
  }
  if (str(d, 0, 'Rar!')) return { label: 'RAR compactado', mime: 'application/vnd.rar', kind: 'archive' };
  if (has(d, 0, [0x37, 0x7a, 0xbc, 0xaf])) return { label: '7-Zip compactado', mime: 'application/x-7z-compressed', kind: 'archive' };
  if (has(d, 0, [0x1f, 0x8b])) return { label: 'GZIP compactado', mime: 'application/gzip', kind: 'archive' };
  if (str(d, 0, 'MZ')) return { label: 'Programa do Windows (EXE/DLL)', mime: 'application/x-msdownload', kind: 'program' };
  if (has(d, 0, [0x7f, 0x45, 0x4c, 0x46])) return { label: 'Programa Linux/Android (ELF)', mime: 'application/x-elf', kind: 'program' };
  if (has(d, 0, [0xcf, 0xfa, 0xed, 0xfe]) || has(d, 0, [0xca, 0xfe, 0xba, 0xbe])) return { label: 'Programa do Mac', mime: 'application/x-mach-binary', kind: 'program' };
  if (has(d, 0, [0xd0, 0xcf, 0x11, 0xe0])) return { label: 'Documento Office antigo (DOC/XLS)', mime: 'application/msword', kind: 'office' };
  if (has(d, 0, [0x4c, 0x00, 0x00, 0x00])) return { label: 'Atalho do Windows (LNK)', mime: 'application/x-ms-shortcut', kind: 'program' };
  const start = d.toString('utf8', 0, Math.min(d.length, 2000)).trim().toLowerCase();
  if (start.startsWith('<!doctype html') || start.startsWith('<html') || start.includes('<head')) return { label: 'Página HTML', mime: 'text/html', kind: 'text' };
  if (start.startsWith('#!')) return { label: 'Script (Linux/Mac)', mime: 'text/x-shellscript', kind: 'program' };
  if (start.startsWith('{\\rtf')) return { label: 'Documento RTF', mime: 'application/rtf', kind: 'text' };
  let bad = 0;
  const n = Math.min(d.length, 4000);
  for (let i = 0; i < n; i++) {
    const c = d[i];
    if (c < 9 || (c > 13 && c < 32)) bad++;
  }
  if (bad < n / 50 + 1) return { label: 'Texto', mime: 'text/plain', kind: 'text' };
  return { label: 'desconhecido', mime: 'application/octet-stream', kind: 'other' };
}

/** Família esperada para cada extensão — para detectar extensão "mentirosa". */
const EXT_FAMILY: Record<string, Kind[]> = {
  png: ['image'], jpg: ['image'], jpeg: ['image'], gif: ['image'], webp: ['image'], bmp: ['image'],
  pdf: ['pdf'], docx: ['docx'], docm: ['docx'], doc: ['office'], xlsx: ['office'], xlsm: ['office'], xls: ['office'], pptx: ['office'], pptm: ['office'],
  txt: ['text'], csv: ['text'], log: ['text'], eml: ['text'], html: ['text'], htm: ['text'], rtf: ['text'],
  zip: ['archive', 'docx', 'office'], rar: ['archive'], '7z': ['archive'],
  mp4: ['media'], mp3: ['media'], mov: ['media'], heic: ['media'],
};

/** Lista os nomes dentro de um .zip lendo o "diretório central" (sem descompactar nada). */
export function zipNames(d: Buffer): string[] | null {
  let eocd = -1;
  for (let i = d.length - 22; i >= Math.max(0, d.length - 70000); i--) {
    if (d[i] === 0x50 && d[i + 1] === 0x4b && d[i + 2] === 0x05 && d[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const names: string[] = [];
  const count = d.readUInt16LE(eocd + 10);
  let p = d.readUInt32LE(eocd + 16);
  for (let k = 0; k < count && p + 46 <= d.length && names.length < 3000; k++) {
    if (d.readUInt32LE(p) !== 0x02014b50) break;
    const nl = d.readUInt16LE(p + 28);
    const el = d.readUInt16LE(p + 30);
    const cl = d.readUInt16LE(p + 32);
    names.push(d.toString('utf8', p + 46, p + 46 + nl));
    p += 46 + nl + el + cl;
  }
  return names;
}

function inspectZip(d: Buffer, r: FileReport) {
  const names = zipNames(d);
  if (!names) {
    r.facts.push('Não foi possível ler o conteúdo compactado (pode estar protegido ou corrompido)');
    r.risk += 15;
    return;
  }
  for (const n of names) {
    const ln = n.toLowerCase();
    const ext = ln.includes('.') ? ln.slice(ln.lastIndexOf('.') + 1) : '';
    if (ln.endsWith('vbaproject.bin')) {
      r.redFlags.push('O documento contém MACROS (código VBA) — muito usadas em golpes por e-mail');
      r.risk += 40;
    }
    if (ln.includes('externallinks')) {
      r.redFlags.push('O documento puxa conteúdo externo da internet');
      r.risk += 10;
    }
    if (ln.endsWith('activex1.xml') || ln.includes('oleobject')) {
      r.redFlags.push('O documento tem objetos embutidos (OLE/ActiveX)');
      r.risk += 20;
    }
    if (EXEC_EXT.has(ext) && !ln.startsWith('meta-inf')) {
      r.redFlags.push(`Dentro do compactado há um programa: ${n.slice(0, 80)}`);
      r.risk += 35;
    }
  }
  r.facts.push(`Conteúdo compactado (${names.length} itens): ${names.slice(0, 20).join(', ')}${names.length > 20 ? '…' : ''}`);
  if ((r.kind === 'docx' || r.kind === 'office') && !r.redFlags.length) r.goodSigns.push('Documento sem macros nem objetos embutidos');
}

const count = (s: string, sub: string) => s.split(sub).length - 1;

function inspectPdf(d: Buffer, r: FileReport) {
  const s = d.toString('latin1');
  const js = count(s, '/JavaScript') + count(s, '/JS ') + count(s, '/JS(');
  const open = count(s, '/OpenAction') + count(s, '/AA ');
  const launch = count(s, '/Launch');
  const emb = count(s, '/EmbeddedFile');
  const forms = count(s, '/AcroForm');
  if (js) {
    r.redFlags.push(`O PDF contém JavaScript (${js}x)`);
    r.risk += 30;
  }
  if (launch) {
    r.redFlags.push('O PDF tenta abrir/executar outro programa (/Launch)');
    r.risk += 45;
  }
  if (emb) {
    r.redFlags.push('O PDF tem arquivos escondidos dentro (/EmbeddedFile)');
    r.risk += 25;
  }
  if (open && js) {
    r.redFlags.push('O PDF executa uma ação automática ao ser aberto');
    r.risk += 15;
  }
  if (forms) r.facts.push('O PDF contém formulário (campos para preencher)');
  const re = /\/URI\s*\(([^)]{4,300})\)/g;
  const urls = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) && urls.size < 20) urls.add(m[1]);
  for (const u of urls) {
    r.urls.push(u);
    checkUrlStructure(u, r);
  }
  if (!js && !launch && !emb) r.goodSigns.push('PDF sem JavaScript, sem arquivos embutidos e sem comandos de execução');
}

function inspectBinary(d: Buffer, r: FileReport) {
  const s = d.toString('latin1', 0, Math.min(d.length, 20 * 1048576));
  const low = s.toLowerCase();
  for (const k of ['keylog', 'getasynckeystate', 'virtualallocex', 'createremotethread', 'writeprocessmemory', 'your files have been encrypted', 'mimikatz', 'powershell -enc', 'cmd.exe /c', 'bitcoin']) {
    if (low.includes(k)) {
      r.redFlags.push(`Trecho suspeito dentro do programa: "${k}"`);
      r.risk += 15;
    }
  }
  const urls = s.match(/https?:\/\/[\x21-\x7e]{4,200}/g) ?? [];
  r.urls.push(...[...new Set(urls)].slice(0, 15));
}

export function inspectFile(buf: Buffer, originalName: string, declaredMime: string): FileReport {
  const name = originalName.normalize('NFC');
  const lower = name.toLowerCase();
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.') + 1) : '';
  const sig = signature(buf);
  const r: FileReport = { ...newReport(sig.label), kind: sig.kind, mime: sig.mime, ext, sha256: crypto.createHash('sha256').update(buf).digest('hex') };
  r.facts.push(`Nome do arquivo: ${name.slice(0, 120)}`, `Tamanho: ${(buf.length / 1024).toFixed(1)} KB`, `SHA-256: ${r.sha256}`);
  if (declaredMime && declaredMime !== 'application/octet-stream') r.facts.push(`Tipo informado pelo navegador: ${declaredMime}`);

  const parts = lower.split('.');
  if (parts.length >= 3 && EXEC_EXT.has(ext)) {
    r.redFlags.push(`Extensão dupla escondendo um programa (".${parts[parts.length - 2]}.${ext}")`);
    r.risk += 45;
  }
  if (/[‮‭‎‏]/.test(name)) {
    r.redFlags.push('O nome usa caractere invisível que inverte o texto para disfarçar a extensão');
    r.risk += 50;
  }
  if (EXEC_EXT.has(ext) || sig.kind === 'program') {
    r.redFlags.push(`É um programa/instalador capaz de executar ações no aparelho (${ext ? '.' + ext : sig.label})`);
    r.risk += 35;
  }
  if (MACRO_EXT.has(ext)) {
    r.redFlags.push(`Documento do Office com macros habilitadas (.${ext})`);
    r.risk += 35;
  }
  const expected = EXT_FAMILY[ext];
  if (expected && sig.label !== 'desconhecido' && !expected.includes(sig.kind)) {
    r.redFlags.push(`A extensão diz ".${ext}", mas o conteúdo real é: ${sig.label}`);
    r.risk += 40;
  }

  if (['archive', 'docx', 'office'].includes(sig.kind) || sig.label.includes('APK') || sig.label.includes('JAR')) inspectZip(buf, r);
  if (sig.kind === 'pdf') inspectPdf(buf, r);
  if (sig.kind === 'program') inspectBinary(buf, r);
  if (sig.kind === 'image') r.goodSigns.push('Imagens comuns não executam código sozinhas — o risco está no conteúdo mostrado');
  if (sig.kind === 'text') {
    const txt = buf.toString('utf8', 0, Math.min(buf.length, 200_000));
    mergeInto(r, inspectText(txt), 0.6);
    if (/<script|eval\(|document\.write|atob\(|fromCharCode/i.test(txt)) {
      r.redFlags.push('Contém código que executa no navegador (script), possivelmente ofuscado');
      r.risk += 15;
    }
    if (/<form[^>]+action=|type=["']?password/i.test(txt)) {
      r.redFlags.push('Página com formulário de senha embutido (técnica de phishing por anexo HTML)');
      r.risk += 30;
    }
  }
  r.risk = Math.min(100, r.risk);
  return r;
}
