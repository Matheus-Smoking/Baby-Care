import { MailX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { MEMBER_NAME_MAX } from '@/domain/family/family';
import type { Invite } from '@/domain/family/invite';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { TextField } from '@/ui/field';
import { EmptyState } from '@/ui/states';

interface AcceptInviteScreenProps {
  /** `null`: não existe, venceu ou é para outra conta. */
  invite: Invite | null;
  email: string;
  suggestedName: string;
  online: boolean;
  busy: boolean;
  onAccept: (name: string) => void;
  onRetry: () => void;
  onOtherAccount: () => void;
}

export function AcceptInviteScreen(props: AcceptInviteScreenProps) {
  const { invite, email, suggestedName, online, busy, onAccept, onRetry, onOtherAccount } = props;
  const [name, setName] = useState(suggestedName);
  const [accepted, setAccepted] = useState(false);
  if (!invite) {
    return (
      <EmptyState
        icon={<MailX size={32} />}
        title="Este convite não vale para esta conta"
        action={
          <div className="flex flex-col gap-2">
            <Button onClick={onOtherAccount}>Usar outra conta</Button>
            <Button variant="secondary" onClick={onRetry}>
              Verificar de novo
            </Button>
          </div>
        }
      >
        Você entrou como <b className="break-words">{email}</b>. O convite pode ser para outro
        e-mail, já ter sido usado, cancelado ou ter vencido. Se for o caso, peça um novo.
      </EmptyState>
    );
  }
  const ready = accepted && online && !busy && name.trim() !== '';
  return (
    <form
      className="mx-auto flex max-w-md flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onAccept(name);
      }}
    >
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">
          {invite.invitedByName} convidou você
        </h1>
        <p className="mt-2 text-muted">
          {invite.role === 'caregiver'
            ? 'Você vai ver a rotina da criança e também registrar sono, alimentação e fraldas.'
            : 'Você vai acompanhar a rotina da criança em tempo real, sem alterar nada.'}
        </p>
      </header>
      <TextField
        label="Seu nome para a família"
        hint="As outras pessoas da família veem este nome."
        value={name}
        maxLength={MEMBER_NAME_MAX}
        onChange={setName}
      />
      <div>
        <Checkbox checked={accepted} onChange={setAccepted}>
          Concordo com o uso dos dados
        </Checkbox>
        <Link
          to="/privacidade"
          className="inline-flex min-h-12 items-center text-accent underline underline-offset-4"
        >
          Ler como os dados são usados
        </Link>
      </div>
      {!online && (
        <p role="alert" className="text-danger">
          Entrar na família precisa de internet.
        </p>
      )}
      <Button type="submit" disabled={!ready}>
        {busy ? 'Entrando…' : 'Entrar na família'}
      </Button>
      <Button variant="ghost" onClick={onOtherAccount}>
        Usar outra conta
      </Button>
    </form>
  );
}
