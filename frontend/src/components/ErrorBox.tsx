import { RefreshCw } from 'lucide-react';
import { Alert } from './ui/primitives';
import { Button } from './ui/button';

export function ErrorBox({ error, onRetry }: { error: { message: string }; onRetry?: () => void }) {
  return (
    <Alert tone="error" title="Não foi possível carregar">
      <p>{error.message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden /> Tentar de novo
        </Button>
      )}
    </Alert>
  );
}
