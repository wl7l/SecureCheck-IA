import { z } from 'zod';

/** Preferências de acessibilidade salvas por usuário. */
export const preferencesSchema = z
  .object({
    theme: z.enum(['light', 'dark', 'system']),
    highContrast: z.boolean(),
    fontScale: z.number().min(0.875).max(1.5),
    easyMode: z.boolean(),
    reduceMotion: z.boolean(),
  })
  .strict();

export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = {
  theme: 'system',
  highContrast: false,
  fontScale: 1,
  easyMode: false,
  reduceMotion: false,
};

/** Junta o que está salvo com os padrões, descartando chaves desconhecidas/inválidas. */
export function publicPreferences(raw: unknown): Preferences {
  const merged = { ...DEFAULT_PREFERENCES, ...(typeof raw === 'object' && raw ? raw : {}) };
  const parsed = preferencesSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
}
