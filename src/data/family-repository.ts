import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { z } from 'zod';
import { childDetailsSchema, type Child, type ChildDetails } from '@/domain/family/child';
import { familySchema, type Family } from '@/domain/family/family';
import { database, notePendingWrites } from './database';

export const PRIVACY_VERSION = 1;

type Next<T> = (value: T) => void;
type Fail = (error: Error) => void;

const profileSchema = z.object({
  familyIds: z.array(z.string()),
  activeFamilyId: z.string(),
  activeChildId: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;

export type ProfileState =
  | { kind: 'missing' }
  /** Sem internet e sem cópia local: não dá para saber se a conta é nova. */
  | { kind: 'unknown-offline' }
  /** Cadastro enviado, ainda sem confirmação do servidor. */
  | { kind: 'creating' }
  | { kind: 'ready'; profile: Profile };

/** Converte exceção de leitura em erro do observador, em vez de derrubar o listener. */
const guarded =
  <S, T>(read: (snapshot: S) => T, next: Next<T>, fail: Fail) =>
  (snapshot: S) => {
    let value: T;
    try {
      value = read(snapshot);
    } catch (error) {
      fail(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    next(value);
  };

/** A tela não espera o servidor: sem internet, a promessa só resolve na reconexão. */
function write(promise: Promise<void>): Promise<void> {
  notePendingWrites();
  return promise;
}

const familyRef = (familyId: string) => doc(database(), 'families', familyId);
const childrenRef = (familyId: string) => collection(database(), 'families', familyId, 'children');
const childRef = (familyId: string, childId: string) => doc(childrenRef(familyId), childId);
const avatarRef = (familyId: string, childId: string) =>
  doc(childRef(familyId, childId), 'media', 'avatar');
const userRef = (uid: string) => doc(database(), 'users', uid);

export async function isEmailAllowed(email: string): Promise<boolean> {
  const snapshot = await getDocFromServer(doc(database(), 'access', email.toLowerCase()));
  return snapshot.data()?.enabled === true;
}

export const observeProfile = (uid: string, next: Next<ProfileState>, fail: Fail) =>
  onSnapshot(
    userRef(uid),
    { includeMetadataChanges: true },
    guarded(
      (snapshot: DocumentSnapshot): ProfileState => {
        const data = snapshot.data();
        if (!data) return { kind: snapshot.metadata.fromCache ? 'unknown-offline' : 'missing' };
        if (data.createdAt === null) return { kind: 'creating' };
        return { kind: 'ready', profile: profileSchema.parse(data) };
      },
      next,
      fail,
    ),
    fail,
  );

export const observeFamily = (familyId: string, next: Next<Family>, fail: Fail) =>
  onSnapshot(
    familyRef(familyId),
    guarded(
      (snapshot: DocumentSnapshot) => ({ id: snapshot.id, ...familySchema.parse(snapshot.data()) }),
      next,
      fail,
    ),
    fail,
  );

export const observeChildren = (familyId: string, next: Next<Child[]>, fail: Fail) =>
  onSnapshot(
    query(childrenRef(familyId), orderBy('birthDate')),
    guarded(
      (snapshot: QuerySnapshot) =>
        snapshot.docs.map((d) => ({ id: d.id, ...childDetailsSchema.parse(d.data()) })),
      next,
      fail,
    ),
    fail,
  );

export const observeAvatar = (
  familyId: string,
  childId: string,
  next: Next<string | null>,
  fail: Fail,
) =>
  onSnapshot(
    avatarRef(familyId, childId),
    guarded(
      (snapshot: DocumentSnapshot) =>
        snapshot.exists() ? z.string().parse(snapshot.get('dataUrl')) : null,
      next,
      fail,
    ),
    fail,
  );

const newChild = (uid: string, details: ChildDetails): DocumentData => ({
  ...details,
  createdBy: uid,
  createdAt: serverTimestamp(),
  updatedBy: uid,
  updatedAt: serverTimestamp(),
  schemaVersion: 1,
});

/** Família, criança e perfil nascem juntos: ou tudo, ou nada. */
export function createFamily(uid: string, details: ChildDetails, timeZone: string) {
  const db = database();
  const family = doc(collection(db, 'families'));
  const child = doc(childrenRef(family.id));
  const batch = writeBatch(db);
  batch.set(family, {
    name: 'Nossa família',
    ownerId: uid,
    members: { [uid]: 'owner' },
    timeZone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
  });
  batch.set(child, newChild(uid, details));
  batch.set(userRef(uid), {
    familyIds: [family.id],
    activeFamilyId: family.id,
    activeChildId: child.id,
    privacyVersion: PRIVACY_VERSION,
    privacyAcceptedAt: serverTimestamp(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
  });
  return write(batch.commit());
}

export function addChild(uid: string, familyId: string, details: ChildDetails) {
  const db = database();
  const child = doc(childrenRef(familyId));
  const batch = writeBatch(db);
  batch.set(child, newChild(uid, details));
  batch.update(userRef(uid), { activeChildId: child.id, updatedAt: serverTimestamp() });
  return write(batch.commit());
}

export const updateChild = (
  uid: string,
  familyId: string,
  childId: string,
  details: ChildDetails,
) =>
  write(
    updateDoc(childRef(familyId, childId), {
      ...details,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }),
  );

export const selectChild = (uid: string, childId: string) =>
  write(updateDoc(userRef(uid), { activeChildId: childId, updatedAt: serverTimestamp() }));

export const saveAvatar = (uid: string, familyId: string, childId: string, dataUrl: string) =>
  write(
    setDoc(avatarRef(familyId, childId), {
      dataUrl,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }),
  );

export const removeAvatar = (familyId: string, childId: string) =>
  write(deleteDoc(avatarRef(familyId, childId)));
