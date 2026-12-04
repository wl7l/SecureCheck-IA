import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Accessibility, BookOpen, Brain, History, Info, LayoutDashboard, Link2, Menu, MessageCircle, Radar, ScanSearch, Settings, ShieldCheck, X,
} from 'lucide-react';
import { usePrefs } from '@/context/PreferencesContext';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { Button } from './ui/button';
import { Spinner } from './ui/primitives';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Proteção',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/analisar', label: 'Nova análise', icon: ScanSearch },
      { to: '/links', label: 'Detector de links', icon: Link2 },
      { to: '/historico', label: 'Histórico', icon: History },
      { to: '/assistente', label: 'Assistente de segurança', icon: MessageCircle },
    ],
  },
  {
    title: 'Aprender',
    items: [
      { to: '/biblioteca', label: 'Biblioteca de estudos', icon: BookOpen },
      { to: '/quiz', label: 'Quiz inteligente', icon: Brain },
      { to: '/ameacas', label: 'Painel de ameaças', icon: Radar },
    ],
  },
  {
    title: 'Preferências',
    items: [
      { to: '/acessibilidade', label: 'Acessibilidade', icon: Accessibility },
      { to: '/configuracoes', label: 'Configurações', icon: Settings },
      { to: '/sobre', label: 'Sobre o SecureCheck', icon: Info },
    ],
  },
];

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-5">
      {NAV.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-xs font-bold uppercase tracking-wider text-muted">{g.title}</p>
          <ul className="flex flex-col gap-0.5">
            {g.items.map((it) => (
              <li key={it.to}>
                <NavLink
                  to={it.to}
                  end={it.to === '/'}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors',
                      isActive ? 'bg-primary-soft text-primary' : 'text-fg/85 hover:bg-surface-2 hover:text-fg',
                    )
                  }
                >
                  <it.icon className="size-5" aria-hidden />
                  <span className="flex-1">{it.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Lembrete de privacidade: não há conta; o histórico fica ligado a este navegador. */
function UserBox() {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-border p-3 text-xs text-muted">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      <p>
        Sem cadastro: seu histórico fica ligado só a este navegador.{' '}
        <Link to="/configuracoes" className="font-semibold text-primary underline">
          Gerenciar dados
        </Link>
      </p>
    </div>
  );
}

export function AppLayout() {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { prefs } = usePrefs();

  const lastPath = useRef(location.pathname);
  useEffect(() => {
    setOpen(false);
    // no primeiro carregamento o foco fica no início (o Tab encontra "Pular para o conteúdo");
    // nas navegações seguintes, leitores de tela passam a ler a nova página
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    document.getElementById('conteudo')?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_1fr]">
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>

      {/* Barra lateral (desktop) */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-border bg-surface p-4 lg:flex">
        <Link to="/" className="px-2 pt-1" aria-label="SecureCheck — início">
          <Logo />
        </Link>
        <NavList />
        <div className="mt-auto">
          <UserBox />
        </div>
      </aside>

      {/* Topo (celular/tablet) */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-2 backdrop-blur lg:hidden">
        <Link to="/" aria-label="SecureCheck — início">
          <Logo />
        </Link>
        <Button variant="ghost" size="icon" aria-label="Abrir menu" aria-expanded={open} aria-controls="menu-movel" onClick={() => setOpen(true)}>
          <Menu className="size-6" />
        </Button>
      </header>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.div
              id="menu-movel"
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed inset-y-0 left-0 z-50 flex w-[85%] max-w-xs flex-col gap-5 overflow-y-auto bg-surface p-4 shadow-2xl lg:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: prefs.reduceMotion ? 0 : 0.22 }}
              onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
            >
              <div className="flex items-center justify-between">
                <Logo />
                <Button variant="ghost" size="icon" aria-label="Fechar menu" onClick={() => setOpen(false)} autoFocus>
                  <X className="size-6" />
                </Button>
              </div>
              <NavList onNavigate={() => setOpen(false)} />
              <div className="mt-auto">
                <UserBox />
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <main id="conteudo" tabIndex={-1} className="min-w-0 outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <Suspense fallback={<Spinner />}>
            <motion.div key={location.pathname} initial={prefs.reduceMotion ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
              <Outlet />
            </motion.div>
          </Suspense>
        </div>
      </main>
    </div>
  );
}

export function PageHeader({ title, description, actions, icon }: { title: string; description?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  useEffect(() => {
    document.title = `${title} • SecureCheck`;
  }, [title]);
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-start gap-3">
        {icon && (
          <div className="mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden>
            {icon}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
