import { useCallback, useEffect } from 'react';
import type { AuthUser } from '@/data/auth';
import {
  cancelInvite,
  changeRole,
  createInvite,
  leaveFamily,
  observeInvites,
  removeMember,
  renameMember,
  transferOwnership,
} from '@/data/member-repository';
import type { Family } from '@/domain/family/family';
import { invitePath, isExpired, type Invite } from '@/domain/family/invite';
import { FamilyScreen } from '@/features/family/family-screen';
import { useErasure } from './erasure';
import { startOver } from './leave';
import { useMinute } from './use-now';
import { useObserved, type Subscribe } from './use-observed';
import { useOnline } from './use-online';
import { useSave } from './use-save';

const NONE: Invite[] = [];

interface FamilyPageProps {
  user: AuthUser;
  family: Family;
  childId: string;
}

export function FamilyPage({ user, family, childId }: FamilyPageProps) {
  const { uid } = user;
  const isOwner = family.ownerId === uid;
  const save = useSave();
  const erase = useErasure();
  const online = useOnline();
  const now = useMinute();
  const invites = useObserved(
    useCallback<Subscribe<Invite[]>>(
      (next, fail) => (isOwner ? observeInvites(family.id, next, fail) : () => undefined),
      [family.id, isOwner],
    ),
  );
  const list = invites.status === 'ready' ? invites.value : NONE;
  useEffect(() => {
    // Convite vencido só serviria para guardar o e-mail de alguém.
    for (const invite of list)
      if (isExpired(invite, now)) cancelInvite(family.id, invite.id).catch(() => undefined);
  }, [family.id, list, now]);

  return (
    <FamilyScreen
      family={family}
      uid={uid}
      now={now}
      online={online}
      invites={list}
      linkOf={(id) =>
        `${window.location.origin}${import.meta.env.BASE_URL}#${invitePath(family.id, id)}`
      }
      onInvite={(email, role) => {
        const invite = createInvite(uid, family, user.name, { email, role, childId }, list, now);
        save(invite.saved, { refused: 'O convite foi recusado pelo servidor. Tente de novo.' });
        return invite.id;
      }}
      onCancelInvite={(id) => save(cancelInvite(family.id, id), { message: 'Convite cancelado' })}
      onRename={(name) => save(renameMember(family.id, uid, name), { message: 'Nome salvo' })}
      onRole={(member, role) =>
        save(changeRole(family.id, member, role), { message: 'Acesso alterado' })
      }
      onRemove={(member) =>
        save(removeMember(family.id, member), { message: 'Pessoa removida da família' })
      }
      onTransfer={(member) =>
        erase({
          title: 'Passando a responsabilidade',
          identity: true,
          steps: [() => transferOwnership(family.id, uid, member, list)],
          done: 'Responsabilidade transferida',
        })
      }
      onLeave={() =>
        erase({
          title: 'Saindo da família',
          identity: false,
          steps: [() => leaveFamily(family.id, uid), () => startOver('#/')],
        })
      }
    />
  );
}
