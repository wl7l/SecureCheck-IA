import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import type { Preferences } from '@/lib/types';

export const DEFAULT_PREFS: Preferences = { theme: 'system', highContrast: false, fontScale: 1, easyMode: false, reduceMotion: false };
const KEY = 'securecheck:prefs';

function readLocal(): Preferences {
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return DEFAULT_PREFS;
  }
}

/** Aplica as preferências no <html> (classes de tema/contraste/movimento e tamanho da fonte). */
export function applyPrefs(p: Preferences) {
  const root = document.documentElement;
  const dark = p.theme === 'dark' || (p.theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  root.classList.toggle('dark', Boolean(dark));
  root.classList.toggle('high-contrast', p.highContrast);
  root.classList.toggle('reduce-motion', p.reduceMotion);
  root.style.fontSize = `${Math.round(p.fontScale * 100)}%`;
}

interface PrefsState {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
  syncStatus: 'local' | 'saving' | 'saved' | 'error';
}

const Ctx = createContext<PrefsState | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(readLocal);
  const [syncStatus, setSync] = useState<PrefsState['syncStatus']>('local');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Não há conta: as preferências valem neste navegador e são copiadas para o servidor
  // (o modo fácil, por exemplo, muda o texto das análises geradas lá).
  useEffect(() => {
    let cancelled = false;
    const local = readLocal();
    const isDefault = (p: Preferences) => JSON.stringify(p) === JSON.stringify(DEFAULT_PREFS);
    api<{ visitor: { preferences: Preferences } | null }>('/me')
      .then(({ visitor }) => {
        if (cancelled) return;
        const server = visitor ? { ...DEFAULT_PREFS, ...visitor.preferences } : null;
        if (server && isDefault(local) && !isDefault(server)) {
          setPrefs(server); // o navegador perdeu o localStorage, mas o servidor lembra
          setSync('saved');
        } else if ((server && JSON.stringify(server) !== JSON.stringify(local)) || (!server && !isDefault(local))) {
          api('/me/preferences', { method: 'PUT', body: local })
            .then(() => !cancelled && setSync('saved'))
            .catch(() => !cancelled && setSync('error'));
        } else if (server) setSync('saved');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    applyPrefs(prefs);
    localStorage.setItem(KEY, JSON.stringify(prefs));
  }, [prefs]);

  // acompanha mudança de tema do sistema
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const on = () => applyPrefs(prefs);
    mq?.addEventListener('change', on);
    return () => mq?.removeEventListener('change', on);
  }, [prefs]);

  const persist = useCallback(
    (next: Preferences) => {
      clearTimeout(timer.current);
      setSync('saving');
      timer.current = setTimeout(() => {
        api('/me/preferences', { method: 'PUT', body: next })
          .then(() => setSync('saved'))
          .catch(() => setSync('error'));
      }, 400);
    },
    [],
  );

  const value = useMemo<PrefsState>(
    () => ({
      prefs,
      syncStatus,
      update(patch) {
        setPrefs((p) => {
          const next = { ...p, ...patch, fontScale: Math.min(1.5, Math.max(0.875, Math.round((patch.fontScale ?? p.fontScale) * 1000) / 1000)) };
          persist(next);
          return next;
        });
      },
      reset() {
        setPrefs(DEFAULT_PREFS);
        persist(DEFAULT_PREFS);
      },
    }),
    [prefs, syncStatus, persist],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePrefs fora do PreferencesProvider');
  return c;
}
