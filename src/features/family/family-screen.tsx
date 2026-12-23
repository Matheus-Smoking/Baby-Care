import { UserPlus } from 'lucide-react';
import { useState } from 'react';
import { memberName, MEMBER_NAME_MAX, roleLabels, type Family } from '@/domain/family/family';
import { isExpired, type Invite, type InviteRole } from '@/domain/family/invite';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ConfirmDialog, Sheet } from '@/ui/dialog';
import { TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';
import { InviteForm, InviteLink, roleOptions } from './invite-form';

interface FamilyScreenProps {
  family: Family;
  uid: string;
  now: number;
  online: boolean;
  /** Vazio para quem não é responsável. */
  invites: readonly Invite[];
  linkOf: (inviteId: string) => string;
  /** Devolve o identificador do convite criado. */
  onInvite: (email: string, role: InviteRole) => string;
  onCancelInvite: (inviteId: string) => void;
  onRename: (name: string) => void;
  onRole: (uid: string, role: InviteRole) => void;
  onRemove: (uid: string) => void;
  onTransfer: (uid: string) => void;
  onLeave: () => void;
}

type Panel = { kind: 'invite' } | { kind: 'link'; id: string; email: string } | null;

export function FamilyScreen(props: FamilyScreenProps) {
  const { family, uid, now, online, invites, linkOf } = props;
  const isOwner = family.ownerId === uid;
  const [panel, setPanel] = useState<Panel>(null);
  const [managing, setManaging] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  // Responsável primeiro; depois, por nome.
  const people = Object.entries(family.members)
    .map(([id, role]) => ({ id, role, name: memberName(family, id) }))
    .sort(
      (a, b) =>
        Number(b.role === 'owner') - Number(a.role === 'owner') || a.name.localeCompare(b.name),
    );

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Família</h1>
      <Card>
        <h2 className="font-semibold">Quem participa</h2>
        <ul className="mt-2 divide-y divide-line">
          {people.map(({ id, role, name }) => (
            <li key={id} className="flex min-h-14 items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block font-semibold break-words">
                  {name}
                  {id === uid && ' (você)'}
                </span>
                <span className="text-sm text-muted">{roleLabels[role]}</span>
              </span>
              {isOwner && id !== uid && (
                <Button
                  variant="ghost"
                  className="px-4"
                  aria-label={`Gerenciar ${name}`}
                  onClick={() => setManaging(id)}
                >
                  Gerenciar
                </Button>
              )}
            </li>
          ))}
        </ul>
        {isOwner && (
          <Button
            className="mt-3 w-full"
            disabled={!online}
            onClick={() => setPanel({ kind: 'invite' })}
          >
            <UserPlus aria-hidden size={20} />
            Convidar alguém
          </Button>
        )}
        {isOwner && !online && (
          <p className="mt-2 text-sm text-muted">Convidar precisa de internet.</p>
        )}
      </Card>

      {isOwner && invites.length > 0 && (
        <Card>
          <h2 className="font-semibold">Convites enviados</h2>
          <ul className="mt-2 divide-y divide-line">
            {invites.map((invite) => {
              const expired = isExpired(invite, now);
              return (
                <li key={invite.id} className="py-3">
                  <p className="break-words">{invite.email}</p>
                  <p className="text-sm text-muted">
                    {roleLabels[invite.role]} · {expired ? 'venceu' : 'aguardando a pessoa entrar'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {!expired && (
                      <Button
                        variant="ghost"
                        className="px-3"
                        onClick={() =>
                          setPanel({ kind: 'link', id: invite.id, email: invite.email })
                        }
                      >
                        Ver link
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className="px-3 text-danger"
                      onClick={() => props.onCancelInvite(invite.id)}
                    >
                      {expired ? 'Remover' : 'Cancelar convite'}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card>
        <OwnName
          key={family.names[uid] ?? ''}
          current={family.names[uid] ?? ''}
          onSave={props.onRename}
        />
      </Card>

      {isOwner ? (
        <p className="text-sm text-muted">
          Você é responsável pela família. Para sair, passe antes a responsabilidade a outra pessoa.
        </p>
      ) : (
        <Button variant="secondary" disabled={!online} onClick={() => setLeaving(true)}>
          Sair da família
        </Button>
      )}

      <Sheet
        open={panel?.kind === 'invite'}
        onOpenChange={(open) => !open && setPanel(null)}
        title="Convidar alguém"
        description="A pessoa entra com a conta Google do e-mail que você informar."
      >
        <InviteForm
          onInvite={(email, role) =>
            setPanel({ kind: 'link', id: props.onInvite(email, role), email })
          }
        />
      </Sheet>
      <Sheet
        open={panel?.kind === 'link'}
        onOpenChange={(open) => !open && setPanel(null)}
        title="Envie este link"
      >
        {panel?.kind === 'link' && <InviteLink url={linkOf(panel.id)} email={panel.email} />}
      </Sheet>
      {managing && family.members[managing] && family.members[managing] !== 'owner' && (
        <ManageMember
          name={memberName(family, managing)}
          role={family.members[managing]}
          pendingInvites={invites.length > 0}
          onClose={() => setManaging(null)}
          onRole={(role) => props.onRole(managing, role)}
          onRemove={() => props.onRemove(managing)}
          onTransfer={() => props.onTransfer(managing)}
        />
      )}
      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title="Sair da família?"
        description="Você deixa de ver os registros. Os que você fez continuam com a família, sem o seu nome. Para voltar, só com novo convite."
        confirmLabel="Sair da família"
        onConfirm={props.onLeave}
      />
    </div>
  );
}

function OwnName({ current, onSave }: { current: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(current);
  const valid = name.trim() !== '' && name.trim() !== current;
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (valid) onSave(name);
      }}
    >
      <TextField
        label="Seu nome para a família"
        hint="Aparece ao lado do que você registrar."
        value={name}
        maxLength={MEMBER_NAME_MAX}
        onChange={setName}
      />
      <Button type="submit" variant="secondary" disabled={!valid}>
        Salvar nome
      </Button>
    </form>
  );
}

interface ManageMemberProps {
  name: string;
  role: InviteRole;
  pendingInvites: boolean;
  onClose: () => void;
  onRole: (role: InviteRole) => void;
  onRemove: () => void;
  onTransfer: () => void;
}

function ManageMember(props: ManageMemberProps) {
  const { name, role, pendingInvites, onClose, onRole, onRemove, onTransfer } = props;
  const [confirming, setConfirming] = useState<'remove' | 'transfer' | null>(null);
  const finish = (action: () => void) => () => {
    action();
    onClose();
  };
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={name}>
      <div className="flex flex-col gap-4">
        <SegmentedControl label="Acesso" options={roleOptions} value={role} onChange={onRole} />
        <p className="text-sm text-muted">
          Cuidador registra e edita. Quem só acompanha vê tudo, mas não altera nada.
        </p>
        <Button variant="secondary" onClick={() => setConfirming('transfer')}>
          Tornar responsável
        </Button>
        <Button variant="ghost" className="text-danger" onClick={() => setConfirming('remove')}>
          Remover da família
        </Button>
      </div>
      <ConfirmDialog
        open={confirming === 'transfer'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={`Passar a responsabilidade para ${name}?`}
        description="Essa pessoa passa a convidar, remover e apagar dados. Você vira cuidador e não consegue desfazer sozinho. Convites pendentes são cancelados. O Google vai pedir para você confirmar a conta."
        confirmLabel="Passar responsabilidade"
        onConfirm={finish(onTransfer)}
      />
      <ConfirmDialog
        open={confirming === 'remove'}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={`Remover ${name}?`}
        description={`A pessoa perde o acesso na hora. Os registros que ela fez continuam. O que ela já viu ou baixou não pode ser apagado daqui.${pendingInvites ? ' Há convites pendentes: cancele o que for para ela, ou ela poderá voltar.' : ''}`}
        confirmLabel="Remover"
        onConfirm={finish(onRemove)}
      />
    </Sheet>
  );
}
