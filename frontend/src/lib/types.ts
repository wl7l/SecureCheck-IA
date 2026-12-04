export type Verdict = 'safe' | 'suspicious' | 'high_risk';
export type ContentType = 'text' | 'file' | 'image' | 'link';

export interface Preferences {
  theme: 'light' | 'dark' | 'system';
  highContrast: boolean;
  fontScale: number;
  easyMode: boolean;
  reduceMotion: boolean;
}

export interface Evidence {
  source: 'ia' | 'inspecao' | 'reputacao' | 'rede';
  detail: string;
}

export interface LinkCheck {
  label: string;
  status: 'ok' | 'warn' | 'bad' | 'info';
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
  reputation: { service: string; status: 'listed' | 'clean' | 'not_configured' | 'error'; detail: string }[];
  checks: LinkCheck[];
}

export interface AnalysisResult {
  verdict: Verdict;
  riskScore: number;
  summary: string;
  explanation: string;
  suspiciousElements: string[];
  consequences: string[];
  actions: string[];
  recommendations: string[];
  evidence: Evidence[];
  threatTypes: string[];
  limitations: string[];
  engine: string;
  aiUsed: boolean;
  extraction?: { method: string; chars: number; note?: string };
  technical: { realType: string; facts: string[]; flags: string[]; goodSigns: string[]; localScore: number };
  link?: LinkReport;
}

export interface Analysis {
  id: string;
  contentType: ContentType;
  verdict: Verdict;
  riskScore: number;
  title: string;
  summary: string;
  engine: string;
  result: AnalysisResult;
  inputMeta: Record<string, unknown>;
  createdAt: string;
}
export type AnalysisSummary = Omit<Analysis, 'result'>;

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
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

export interface LessonSummary {
  id: string;
  title: string;
  category: string;
  difficulty: 'iniciante' | 'intermediario' | 'avancado';
  minutes: number;
  summary: string;
  image: string | null;
  completed: boolean;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: string;
  total: number;
  completed: number;
}

export interface Lesson extends Omit<LessonSummary, 'category'> {
  category: Omit<Category, 'total' | 'completed'>;
  normal: Block[];
  easy: Block[];
  next: { id: string; title: string } | null;
  prev: { id: string; title: string } | null;
}
