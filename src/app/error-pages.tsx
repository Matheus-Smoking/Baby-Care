import { Compass } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/ui/button';
import { EmptyState, ErrorState } from '@/ui/states';

export function NotFound() {
  const navigate = useNavigate();
  return (
    <EmptyState
      icon={<Compass size={32} />}
      title="Página não encontrada"
      action={<Button onClick={() => void navigate('/')}>Ir para o início</Button>}
    >
      O endereço pode ter mudado.
    </EmptyState>
  );
}

export function RouteError() {
  return (
    <ErrorState
      title="Não foi possível abrir esta tela"
      onRetry={() => window.location.reload()}
      retryLabel="Recarregar"
    >
      Recarregue a página. Se continuar, verifique sua conexão.
    </ErrorState>
  );
}
