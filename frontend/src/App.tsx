import { lazy } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { PreferencesProvider } from './context/PreferencesContext';
import { AppLayout } from './components/Layout';
import NotFound, { RouteError } from './pages/NotFound';

// cada página é um arquivo separado, baixado só quando é aberta (code splitting)
const Home = lazy(() => import('./pages/Home'));
const Analyze = lazy(() => import('./pages/Analyze'));
const AnalysisDetail = lazy(() => import('./pages/AnalysisDetail'));
const LinkChecker = lazy(() => import('./pages/LinkChecker'));
const HistoryPage = lazy(() => import('./pages/History'));
const Assistant = lazy(() => import('./pages/Assistant'));
const Library = lazy(() => import('./pages/Library'));
const LessonPage = lazy(() => import('./pages/Lesson'));
const Quiz = lazy(() => import('./pages/Quiz'));
const Threats = lazy(() => import('./pages/Threats'));
const AccessibilityPage = lazy(() => import('./pages/AccessibilityPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const About = lazy(() => import('./pages/About'));
const Privacy = lazy(() => import('./pages/Privacy'));

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/analisar', element: <Analyze /> },
      { path: '/analises/:id', element: <AnalysisDetail /> },
      { path: '/links', element: <LinkChecker /> },
      { path: '/historico', element: <HistoryPage /> },
      { path: '/assistente', element: <Assistant /> },
      { path: '/biblioteca', element: <Library /> },
      { path: '/biblioteca/:id', element: <LessonPage /> },
      { path: '/quiz', element: <Quiz /> },
      { path: '/ameacas', element: <Threats /> },
      { path: '/acessibilidade', element: <AccessibilityPage /> },
      { path: '/configuracoes', element: <SettingsPage /> },
      { path: '/sobre', element: <About /> },
      { path: '/privacidade', element: <Privacy /> },
      // endereços antigos da versão com contas
      ...['/entrar', '/cadastro', '/esqueci-senha', '/redefinir-senha', '/perfil'].map((path) => ({ path, element: <Navigate to="/" replace /> })),
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export function App() {
  return (
    <PreferencesProvider>
      <RouterProvider router={router} />
    </PreferencesProvider>
  );
}
