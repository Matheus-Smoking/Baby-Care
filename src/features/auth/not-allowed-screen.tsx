import { Lock } from 'lucide-react';
import { Button } from '@/ui/button';
import { EmptyState } from '@/ui/states';

interface NotAllowedScreenProps {
  email: string;
  onRetry: () => void;
  onSignOut: () => void;
}

export function NotAllowedScreen({ email, onRetry, onSignOut }: NotAllowedScreenProps) {
  return (
    <EmptyState
      icon={<Lock size={32} />}
      title="Acesso ainda não liberado"
      action={
        <div className="flex flex-col gap-2">
          <Button onClick={onRetry}>Verificar de novo</Button>
          <Button variant="secondary" onClick={onSignOut}>
            Usar outra conta
          </Button>
        </div>
      }
    >
      O Baby Care é privado. Peça a quem já usa um convite para <b>{email}</b> e abra o link
      recebido. Para criar uma nova família, peça a liberação a quem administra o aplicativo.
    </EmptyState>
  );
}
