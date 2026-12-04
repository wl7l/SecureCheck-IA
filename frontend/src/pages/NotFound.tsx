import { Link, isRouteErrorResponse, useRouteError } from 'react-router';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/primitives';
import { AppIcon } from '@/components/Logo';

export default function NotFound() {
  return (
    <EmptyState
      icon={<Compass className="size-7" />}
      title="Página não encontrada"
      action={
        <Button asChild>
          <Link to="/">Voltar ao início</Link>
        </Button>
      }
    >
      O endereço pode ter mudado ou não existir. Cuidado com links recebidos por mensagem!
    </EmptyState>
  );
}

/** Erro inesperado de rota (ex.: falha ao baixar uma parte do app após atualização). */
export function RouteError() {
  const err = useRouteError();
  const chunk = err instanceof Error && /dynamically imported module|Importing a module script failed|Failed to fetch/i.test(err.message);
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <AppIcon className="size-16" />
      <h1 className="text-2xl font-extrabold">{isRouteErrorResponse(err) && err.status === 404 ? 'Página não encontrada' : 'Algo deu errado'}</h1>
      <p className="text-muted">{chunk ? 'Uma nova versão do SecureCheck foi publicada. Recarregue a página para continuar.' : 'Ocorreu um erro inesperado. Tente recarregar a página.'}</p>
      <Button onClick={() => window.location.reload()}>Recarregar</Button>
    </div>
  );
}
