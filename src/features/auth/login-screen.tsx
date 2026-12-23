import { useState } from 'react';
import { Link } from 'react-router';
import type { SignInFailure } from '@/data/auth';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';

export const signInMessages: Record<Exclude<SignInFailure, 'popup-closed'>, string> = {
  'popup-blocked':
    'O navegador bloqueou a janela do Google. Permita pop-ups para este site e toque em Entrar de novo.',
  'wrong-account': 'Escolha a mesma conta Google que está usando aqui.',
  network: 'Sem conexão com o Google. Confira a internet e tente de novo.',
  'unauthorized-domain':
    'Este endereço ainda não foi autorizado no Firebase. Veja o passo 2 do guia de configuração.',
  unavailable: 'O login com Google ainda não foi ativado no Firebase.',
  unknown: 'Não foi possível entrar. Tente de novo em instantes.',
};

interface LoginScreenProps {
  onSignIn: () => Promise<SignInFailure | null>;
  initialShared: boolean;
  onSharedChange: (shared: boolean) => void;
}

export function LoginScreen({ onSignIn, initialShared, onSharedChange }: LoginScreenProps) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<SignInFailure | null>(null);
  const [shared, setShared] = useState(initialShared);

  const enter = async () => {
    setBusy(true);
    setFailure(null);
    setFailure(await onSignIn());
    setBusy(false);
  };

  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col justify-center gap-8">
      <header>
        <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="mb-6 size-16" />
        <h1 className="text-4xl font-semibold tracking-tight">Baby Care</h1>
        <p className="mt-3 text-lg text-muted">
          O dia do bebê em um só lugar, para quem cuida dele.
        </p>
      </header>
      <div className="flex flex-col gap-3">
        <Button onClick={() => void enter()} disabled={busy} className="w-full">
          {busy ? 'Aguardando o Google…' : 'Entrar com Google'}
        </Button>
        {failure && failure !== 'popup-closed' && (
          <p role="alert" className="text-danger">
            {signInMessages[failure]}
          </p>
        )}
        <Checkbox
          checked={shared}
          onChange={(value) => {
            setShared(value);
            onSharedChange(value);
          }}
        >
          Este aparelho é compartilhado
          <span className="block text-sm text-muted">
            Sai da conta ao fechar o navegador e não guarda registros aqui.
          </span>
        </Checkbox>
      </div>
      <Link
        to="/privacidade"
        className="flex min-h-12 items-center text-accent underline underline-offset-4"
      >
        Como seus dados são usados
      </Link>
    </div>
  );
}
