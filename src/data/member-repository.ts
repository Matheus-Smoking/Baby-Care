import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { cleanMemberName, roleLabels, type Family } from '@/domain/family/family';
import {
  INVITE_ID,
  inviteSchema,
  isExpired,
  type Invite,
  type InviteRole,
} from '@/domain/family/invite';
import { database, write } from './database';
import { familyRef, newProfile, userRef } from './family-repository';
import { guarded, isDenied, type Fail, type Next } from './observe';

const invitesRef = (familyId: string) => collection(familyRef(familyId), 'invites');

function toInvite(snapshot: DocumentSnapshot): Invite {
  const data = snapshot.data({ serverTimestamps: 'estimate' }) ?? {};
  const at: unknown = data.createdAt;
  return {
    id: snapshot.id,
    ...inviteSchema.parse({ ...data, createdAt: at instanceof Timestamp ? at.toMillis() : at }),
  };
}

/** Só o dono consegue listar. */
export const observeInvites = (familyId: string, next: Next<Invite[]>, fail: Fail) =>
  onSnapshot(
    invitesRef(familyId),
    guarded(
      (snapshot: QuerySnapshot) =>
        snapshot.docs.map(toInvite).sort((a, b) => b.createdAt - a.createdAt),
      next,
      fail,
    ),
    fail,
  );

const newInviteId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

interface NewInvite {
  email: string;
  role: InviteRole;
  childId: string;
}

/**
 * Um convite por e-mail: o novo substitui o anterior, que poderia ter outro papel.
 * Aproveita para apagar os vencidos, que guardam e-mails sem necessidade.
 */
export function createInvite(
  uid: string,
  family: Family,
  personName: string,
  { email, role, childId }: NewInvite,
  current: readonly Invite[],
  now: number,
) {
  const id = newInviteId();
  const batch = writeBatch(database());
  const name = family.names[uid] ?? (cleanMemberName(personName) || roleLabels.owner);
  batch.set(doc(invitesRef(family.id), id), {
    email,
    role,
    childId,
    invitedBy: uid,
    invitedByName: name,
    createdAt: serverTimestamp(),
    schemaVersion: 1,
  });
  if (!family.names[uid])
    batch.update(familyRef(family.id), { [`names.${uid}`]: name, updatedAt: serverTimestamp() });
  for (const invite of current)
    if (invite.email === email || isExpired(invite, now))
      batch.delete(doc(invitesRef(family.id), invite.id));
  return { id, saved: write(batch.commit()) };
}

export const cancelInvite = (familyId: string, inviteId: string) =>
  write(deleteDoc(doc(invitesRef(familyId), inviteId)));

/** `null`: não existe mais ou é para outra conta. O servidor não diz qual, de propósito. */
export async function readInvite(familyId: string, inviteId: string): Promise<Invite | null> {
  if (!INVITE_ID.test(inviteId) || !/^[A-Za-z0-9]{1,64}$/.test(familyId)) return null;
  try {
    const snapshot = await getDocFromServer(doc(invitesRef(familyId), inviteId));
    return snapshot.exists() ? toInvite(snapshot) : null;
  } catch (error) {
    if (isDenied(error)) return null;
    throw error;
  }
}

/** Entrar, criar o perfil e gastar o convite: ou tudo, ou nada. */
export function acceptInvite(uid: string, familyId: string, invite: Invite, personName: string) {
  const batch = writeBatch(database());
  batch.update(familyRef(familyId), {
    [`members.${uid}`]: invite.role,
    [`names.${uid}`]: cleanMemberName(personName),
    joinedWith: invite.id,
    updatedAt: serverTimestamp(),
  });
  batch.set(userRef(uid), newProfile(familyId, invite.childId));
  batch.delete(doc(invitesRef(familyId), invite.id));
  return write(batch.commit());
}

export const renameMember = (familyId: string, uid: string, name: string) =>
  write(
    updateDoc(familyRef(familyId), {
      [`names.${uid}`]: cleanMemberName(name),
      updatedAt: serverTimestamp(),
    }),
  );

export const changeRole = (familyId: string, uid: string, role: InviteRole) =>
  write(updateDoc(familyRef(familyId), { [`members.${uid}`]: role, updatedAt: serverTimestamp() }));

const withoutMember = (uid: string) => ({
  [`members.${uid}`]: deleteField(),
  [`names.${uid}`]: deleteField(),
  updatedAt: serverTimestamp(),
});

export const removeMember = (familyId: string, uid: string) =>
  write(updateDoc(familyRef(familyId), withoutMember(uid)));

/** Os convites do antigo dono deixam de valer; sem utilidade, os e-mails são apagados. */
export function transferOwnership(
  familyId: string,
  from: string,
  to: string,
  invites: readonly Invite[],
) {
  const batch = writeBatch(database());
  batch.update(familyRef(familyId), {
    ownerId: to,
    [`members.${to}`]: 'owner',
    [`members.${from}`]: 'caregiver',
    updatedAt: serverTimestamp(),
  });
  for (const { id } of invites) batch.delete(doc(invitesRef(familyId), id));
  return write(batch.commit());
}

/** Sai levando o próprio perfil. Os registros feitos ficam com a família. */
export function leaveFamily(familyId: string, uid: string) {
  const batch = writeBatch(database());
  batch.update(familyRef(familyId), withoutMember(uid));
  batch.delete(userRef(uid));
  return write(batch.commit());
}

/** Perfil que aponta para uma família da qual a pessoa já não faz parte. */
export const deleteProfile = (uid: string) => write(deleteDoc(userRef(uid)));
