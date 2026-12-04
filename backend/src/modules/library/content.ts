/**
 * Conteúdo da Biblioteca de Estudos. As lições continuam no formato de texto do protótipo
 * (content/lessons/NN.txt, ver legacy/desktop-java/.../Material.java) — fácil de editar sem programar.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type Difficulty = 'iniciante' | 'intermediario' | 'avancado';
export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export type Block =
  | { type: 'p' | 'h' | 'dica' | 'alerta'; text: string }
  | { type: 'img'; src: string; caption: string }
  | { type: 'imgs'; srcs: string[] }
  | { type: 'lista' | 'passos' | 'check'; items: string[] }
  | { type: 'sms'; sender: string; message: string; answer: 'golpe' | 'seguro'; explanation: string }
  | { type: 'site'; url: string; answer: 'golpe' | 'seguro'; explanation: string }
  | { type: 'mito'; statement: string; answer: 'mito' | 'verdade'; explanation: string }
  | { type: 'quiz'; question: string; options: string[]; correct: number; explanation: string }
  | { type: 'senha' };

export interface Lesson {
  id: string;
  title: string;
  category: string;
  difficulty: Difficulty;
  minutes: number;
  summary: string;
  image: string | null;
  normal: Block[];
  easy: Block[];
  /** Texto puro (para busca e para basear as perguntas do quiz). */
  plain: string;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = [path.resolve(here, '../../../content'), path.resolve(process.cwd(), 'content')].find((p) => {
  try {
    readFileSync(path.join(p, 'library.json'));
    return true;
  } catch {
    return false;
  }
})!;

const items = (s: string) => s.split(';;').map((x) => x.trim()).filter(Boolean);
const IMG_RE = /^[a-z0-9_-]+\.(jpg|png|webp|svg)$/i;

export function parseBlock(line: string): Block | null {
  const i = line.indexOf(':');
  if (i < 0) return null;
  const type = line.slice(0, i).trim();
  const f = line.slice(i + 1).split('|').map((x) => x.trim());
  switch (type) {
    case 'p':
    case 'h':
    case 'dica':
    case 'alerta':
      return { type, text: f.join(' | ') };
    case 'img':
      return IMG_RE.test(f[0]) ? { type: 'img', src: f[0], caption: f[1] ?? '' } : null;
    case 'imgs':
      return { type: 'imgs', srcs: f.filter((s) => IMG_RE.test(s)) };
    case 'lista':
    case 'passos':
    case 'check':
      return { type, items: items(f[0]) };
    case 'sms':
      return { type: 'sms', sender: f[0], message: f[1], answer: f[2] === 'seguro' ? 'seguro' : 'golpe', explanation: f[3] ?? '' };
    case 'site':
      return { type: 'site', url: f[0], answer: f[1] === 'seguro' ? 'seguro' : 'golpe', explanation: f[2] ?? '' };
    case 'mito':
      return { type: 'mito', statement: f[0], answer: f[1] === 'verdade' ? 'verdade' : 'mito', explanation: f[2] ?? '' };
    case 'quiz': {
      const options = items(f[1] ?? '');
      return { type: 'quiz', question: f[0], options, correct: Math.max(0, Math.min(options.length - 1, Number(f[2]) - 1)), explanation: f[3] ?? '' };
    }
    case 'senha':
      return { type: 'senha' };
    default:
      return null;
  }
}

function blockText(b: Block): string {
  switch (b.type) {
    case 'p': case 'h': case 'dica': case 'alerta': return b.text;
    case 'lista': case 'passos': case 'check': return b.items.join('. ');
    case 'sms': return `${b.sender}: ${b.message} (${b.answer}) ${b.explanation}`;
    case 'site': return `${b.url} (${b.answer}) ${b.explanation}`;
    case 'mito': return `${b.statement} (${b.answer}) ${b.explanation}`;
    case 'quiz': return `${b.question} ${b.options.join(', ')} ${b.explanation}`;
    case 'img': return b.caption;
    default: return '';
  }
}

function parseLesson(src: string, meta: { id: string; category: string; difficulty: Difficulty }): Lesson {
  let title = '';
  const normal: Block[] = [];
  const easy: Block[] = [];
  let target = normal;
  for (const raw of src.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('titulo:')) title = line.slice(7).trim().replace(/\.$/, '');
    else if (line === '== normal') target = normal;
    else if (line === '== facil') target = easy;
    else {
      const b = parseBlock(line);
      if (b) target.push(b);
    }
  }
  const plain = normal.map(blockText).filter(Boolean).join('\n');
  const firstP = normal.find((b) => b.type === 'p') as { text: string } | undefined;
  const img = normal.find((b) => b.type === 'img' || b.type === 'imgs');
  return {
    ...meta,
    title,
    normal,
    easy,
    plain,
    minutes: Math.max(3, Math.round(plain.split(/\s+/).length / 180)),
    summary: firstP ? (firstP.text.length > 200 ? firstP.text.slice(0, 197).replace(/\s+\S*$/, '') + '…' : firstP.text) : '',
    image: img ? (img.type === 'img' ? img.src : img.type === 'imgs' ? img.srcs[0] : null) : null,
  };
}

function load() {
  const cfg = JSON.parse(readFileSync(path.join(CONTENT_DIR, 'library.json'), 'utf8')) as {
    categories: Category[];
    lessons: { file: string; id: string; category: string; difficulty: Difficulty }[];
  };
  const lessons = cfg.lessons.map((l) => parseLesson(readFileSync(path.join(CONTENT_DIR, 'lessons', `${l.file}.txt`), 'utf8'), l));
  return { categories: cfg.categories, lessons };
}

export const library = load();
export const lessonById = (id: string) => library.lessons.find((l) => l.id === id);
export const CONTENT_PATH = CONTENT_DIR;
