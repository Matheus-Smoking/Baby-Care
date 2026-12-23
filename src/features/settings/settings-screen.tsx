import { Bell, Database, LayoutGrid, Moon, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ConfirmDialog } from '@/ui/dialog';
import { NavList } from '@/ui/nav-list';

interface SettingsScreenProps {
  name: string;
  email: string;
  hasPending: boolean;
  onSignOut: () => void;
  themePicker: ReactNode;
  /** Convite para instalar, quando o navegador permite. */
  install: ReactNode;
  syncStatus: ReactNode;
  version: string;
}

export function SettingsScreen(props: SettingsScreenProps) {
  const { name, email, hasPending, onSignOut, themePicker, install, syncStatus, version } = props;
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Ajustes</h1>
      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="font-semibold">{name || 'Sua conta'}</h2>
          <p className="break-words text-muted">{email}</p>
        </div>
        {syncStatus}
        <Button
          variant="secondary"
          onClick={() => (hasPending ? setConfirming(true) : onSignOut())}
        >
          Sair
        </Button>
      </Card>
      <Card>
        {themePicker}
        <p className="mt-3 text-sm text-muted">
          O tema Noite usa pouco brilho e tons quentes, para o quarto escuro.
        </p>
      </Card>
      {install}
      <NavList
        label="Mais ajustes"
        links={[
          { to: '/ajustes/sono', label: 'Ajustes de sono', Icon: Moon },
          { to: '/ajustes/atalhos', label: 'Atalhos e atividades', Icon: LayoutGrid },
          { to: '/ajustes/lembretes', label: 'Lembretes', Icon: Bell },
          { to: '/ajustes/familia', label: 'Família e convites', Icon: Users },
          { to: '/ajustes/dados', label: 'Backup e exclusão de dados', Icon: Database },
        ]}
      />
      <Link
        to="/privacidade"
        className="flex min-h-12 items-center text-accent underline underline-offset-4"
      >
        Como seus dados são usados
      </Link>
      <p className="text-sm text-muted">Versão {version}</p>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Sair e perder alterações?"
        description="Há alterações salvas só neste aparelho. Se sair agora, elas serão apagadas. Conecte-se à internet para enviá-las antes."
        confirmLabel="Sair mesmo assim"
        onConfirm={onSignOut}
      />
    </div>
  );
}
