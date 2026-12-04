/**
 * Configuração da API, lida das variáveis de ambiente e validada com Zod.
 * Nenhum segredo tem valor padrão em produção: se faltar algo obrigatório, o servidor não sobe.
 */
import { z } from 'zod';

const bool = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL é obrigatória'),
  DATABASE_SSL: bool,
  JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres'),
  /** Origens do frontend autorizadas (CORS e verificação de Origin), separadas por vírgula. */
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  /** Saltos de proxy confiáveis: 'true' = 1; número = quantidade (ex.: Netlify → Render = 2). */
  TRUST_PROXY: z
    .string()
    .optional()
    .transform((v) => (v === 'true' ? 1 : v && /^\d{1,2}$/.test(v) ? Number(v) : 0)),

  // ---- Inteligência artificial
  AI_PROVIDER: z.enum(['auto', 'anthropic', 'gemini', 'none']).default('auto'),
  ANTHROPIC_API_KEY: z.string().optional(),
  ANTHROPIC_MODEL: z.string().default('claude-opus-5-5'),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-flash-latest'),
  /** Limite de chamadas de IA por visitante por hora (proteção de custo/abuso). */
  AI_HOURLY_LIMIT: z.coerce.number().int().positive().default(40),
  /** Chamadas de IA por endereço IP por hora (complementa o limite por visitante). */
  AI_HOURLY_LIMIT_PER_IP: z.coerce.number().int().positive().default(120),

  // ---- Visitantes anônimos (não há contas)
  /** Novos visitantes que um mesmo IP pode criar por hora. */
  NEW_VISITOR_HOURLY_LIMIT: z.coerce.number().int().positive().default(30),
  /** Dias sem uso após os quais os dados de um visitante são apagados automaticamente. */
  VISITOR_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(180),

  // ---- Detector de links
  LINK_NETWORK_CHECKS: z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => v !== 'false' && v !== '0'),
  GOOGLE_SAFE_BROWSING_API_KEY: z.string().optional(),
  URLHAUS_AUTH_KEY: z.string().optional(),

  // ---- OCR
  OCR_ENABLED: z
    .enum(['true', 'false', '1', '0', ''])
    .optional()
    .transform((v) => v !== 'false' && v !== '0'),

  /** Pasta de cache dos dados de idioma do OCR (padrão: pasta temporária do sistema). */
  OCR_CACHE_DIR: z.string().optional(),

  // ---- Uploads
  MAX_UPLOAD_MB: z.coerce.number().positive().max(25).default(10),
});

export type Env = z.infer<typeof schema>;

function load(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuração inválida. Confira o arquivo .env:\n${msg}`);
  }
  return parsed.data;
}

export const env = load();
export const isProd = env.NODE_ENV === 'production';
export const corsOrigins = env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
