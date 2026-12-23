import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
  type CollectionReference,
  type DocumentReference,
} from 'firebase/firestore';
import { database, write } from './database';
import { childRef, childrenRef, familyRef, userRef } from './family-repository';

// Sem servidor próprio, a limpeza é feita daqui, em lotes. A marca `deletingAt` bloqueia novas
// gravações e permite continuar depois se o aplicativo fechar no meio.

const BATCH = 300;
export type Progress = (removed: number) => void;

async function eraseAll(source: CollectionReference, onProgress: Progress) {
  for (;;) {
    const { docs } = await getDocsFromServer(query(source, limit(BATCH)));
    if (docs.length === 0) return;
    const batch = writeBatch(database());
    docs.forEach((document) => batch.delete(document.ref));
    await write(batch.commit());
    onProgress(docs.length);
  }
}

async function eraseChildData(familyId: string, childId: string, onProgress: Progress) {
  const child = childRef(familyId, childId);
  for (const name of ['events', 'timers', 'milestones', 'media'])
    await eraseAll(collection(child, name), onProgress);
  await write(deleteDoc(child));
}

const isMarked = async (target: DocumentReference) => {
  const snapshot = await getDocFromServer(target);
  return !snapshot.exists() || 'deletingAt' in snapshot.data();
};

export async function eraseChild(
  uid: string,
  familyId: string,
  childId: string,
  onProgress: Progress,
) {
  const child = childRef(familyId, childId);
  if (!(await isMarked(child))) {
    await write(
      updateDoc(child, {
        deletingAt: serverTimestamp(),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      }),
    );
  }
  await eraseChildData(familyId, childId, onProgress);
}

export async function eraseFamily(uid: string, familyId: string, onProgress: Progress) {
  const family = familyRef(familyId);
  if (!(await isMarked(family))) {
    await write(updateDoc(family, { deletingAt: serverTimestamp(), updatedAt: serverTimestamp() }));
  }
  const children = await getDocsFromServer(childrenRef(familyId));
  for (const { id } of children.docs) await eraseChildData(familyId, id, onProgress);
  await eraseAll(collection(family, 'invites'), onProgress);
  const batch = writeBatch(database());
  batch.delete(family);
  batch.delete(userRef(uid));
  await write(batch.commit());
}

/** O e-mail liberado pelo administrador também é dado pessoal. */
export const eraseAccess = (email: string) =>
  write(deleteDoc(doc(database(), 'access', email.toLowerCase())));
