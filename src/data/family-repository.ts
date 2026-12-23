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
  type WriteBatch,
  type QuerySnapshot,
} from 'firebase/firestore';
import { z } from 'zod';
import type { ChildSettings } from '@/domain/backup/backup';
import { careSettingsSchema } from '@/domain/family/care';
import { childDetailsSchema, type Child, type ChildDetails } from '@/domain/family/child';
import { cleanMemberName, familySchema, roleLabels, type Family } from '@/domain/family/family';
import { sleepPlanSchema } from '@/domain/guides/sleep-plan';
import { routineSchema } from '@/domain/routine/routine';
import { sleepSettingsSchema } from '@/domain/sleep/settings';
import { database, write } from './database';
import { guarded, type Fail, type Next } from './observe';

export const PRIVACY_VERSION = 1;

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

export const familyRef = (familyId: string) => doc(database(), 'families', familyId);
export const childrenRef = (familyId: string) =>
  collection(database(), 'families', familyId, 'children');
export const childRef = (familyId: string, childId: string) => doc(childrenRef(familyId), childId);
/** `avatar`, `e-{registro}` ou `m-{conquista}`. */
export const mediaRef = (familyId: string, childId: string, name: string) =>
  doc(childRef(familyId, childId), 'media', name);
export const userRef = (uid: string) => doc(database(), 'users', uid);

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
      (snapshot: DocumentSnapshot) => {
        const data = snapshot.data() ?? {};
        return { id: snapshot.id, ...familySchema.parse(data), deleting: 'deletingAt' in data };
      },
      next,
      fail,
    ),
    fail,
  );

/** `null`: nada no aparelho e o servidor ainda não respondeu. */
export const observeChildren = (familyId: string, next: Next<Child[] | null>, fail: Fail) =>
  onSnapshot(
    query(childrenRef(familyId), orderBy('birthDate')),
    { includeMetadataChanges: true },
    guarded(
      (snapshot: QuerySnapshot) =>
        snapshot.empty && snapshot.metadata.fromCache
          ? null
          : snapshot.docs.map((d) => ({
              id: d.id,
              ...childDetailsSchema.parse(d.data()),
              // Ajuste ilegível não pode impedir de abrir a criança: volta ao automático.
              sleepSettings: sleepSettingsSchema
                .nullable()
                .catch(null)
                .parse(d.get('sleepSettings')),
              careSettings: careSettingsSchema.nullable().catch(null).parse(d.get('careSettings')),
              routine: routineSchema.nullable().catch(null).parse(d.get('routine')),
              sleepPlan: sleepPlanSchema.nullable().catch(null).parse(d.get('sleepPlan')),
              deleting: 'deletingAt' in d.data(),
            })),
      next,
      fail,
    ),
    fail,
  );

/** Foto de um registro: `string` grava, `null` apaga e `undefined` não mexe. */
export type PhotoChange = string | null | undefined;

/** Entra no mesmo lote do registro: os dois são aceitos ou recusados juntos. */
export function stagePhoto(
  batch: WriteBatch,
  uid: string,
  { familyId, childId }: { familyId: string; childId: string },
  name: string,
  photo: PhotoChange,
) {
  const ref = mediaRef(familyId, childId, name);
  if (photo === null) batch.delete(ref);
  else if (photo !== undefined)
    batch.set(ref, { dataUrl: photo, updatedBy: uid, updatedAt: serverTimestamp() });
}

/** Foto que o registro diz existir. Se o aparelho ainda não a tem, é erro, e não ausência. */
export const observeRecordPhoto = (
  familyId: string,
  childId: string,
  name: string,
  next: Next<string | null>,
  fail: Fail,
) =>
  onSnapshot(
    mediaRef(familyId, childId, name),
    guarded(
      (snapshot: DocumentSnapshot) => {
        if (snapshot.exists()) return z.string().parse(snapshot.get('dataUrl'));
        if (snapshot.metadata.fromCache) throw new Error('A foto ainda não está neste aparelho');
        return null;
      },
      next,
      fail,
    ),
    fail,
  );

export const observePhoto = (
  familyId: string,
  childId: string,
  name: string,
  next: Next<string | null>,
  fail: Fail,
) =>
  onSnapshot(
    mediaRef(familyId, childId, name),
    guarded(
      (snapshot: DocumentSnapshot) =>
        snapshot.exists() ? z.string().parse(snapshot.get('dataUrl')) : null,
      next,
      fail,
    ),
    fail,
  );

export const newChild = (uid: string, details: ChildDetails): DocumentData => ({
  ...details,
  createdBy: uid,
  createdAt: serverTimestamp(),
  updatedBy: uid,
  updatedAt: serverTimestamp(),
  schemaVersion: 1,
});

export const newProfile = (familyId: string, childId: string): DocumentData => ({
  familyIds: [familyId],
  activeFamilyId: familyId,
  activeChildId: childId,
  privacyVersion: PRIVACY_VERSION,
  privacyAcceptedAt: serverTimestamp(),
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  schemaVersion: 1,
});

/** Família, criança e perfil nascem juntos: ou tudo, ou nada. */
export function createFamily(
  uid: string,
  personName: string,
  details: ChildDetails,
  timeZone: string,
) {
  const db = database();
  const family = doc(collection(db, 'families'));
  const child = doc(childrenRef(family.id));
  const batch = writeBatch(db);
  batch.set(family, {
    name: 'Nossa família',
    ownerId: uid,
    members: { [uid]: 'owner' },
    names: { [uid]: cleanMemberName(personName) || roleLabels.owner },
    timeZone,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    schemaVersion: 1,
  });
  batch.set(child, newChild(uid, details));
  batch.set(userRef(uid), newProfile(family.id, child.id));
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

/** Um ajuste por vez. `null` volta ao padrão. */
export const updateChildSettings = (
  uid: string,
  familyId: string,
  childId: string,
  change: Partial<ChildSettings>,
) =>
  write(
    updateDoc(childRef(familyId, childId), {
      ...change,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }),
  );

export const selectChild = (uid: string, childId: string) =>
  write(updateDoc(userRef(uid), { activeChildId: childId, updatedAt: serverTimestamp() }));

export const savePhoto = (
  uid: string,
  familyId: string,
  childId: string,
  name: string,
  dataUrl: string,
) =>
  write(
    setDoc(mediaRef(familyId, childId, name), {
      dataUrl,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }),
  );

export const removePhoto = (familyId: string, childId: string, name: string) =>
  write(deleteDoc(mediaRef(familyId, childId, name)));
