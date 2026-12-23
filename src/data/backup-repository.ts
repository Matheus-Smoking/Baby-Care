import {
  doc,
  getDocFromServer,
  getDocsFromServer,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import type { ExportedChild, RestorePlan } from '@/domain/backup/backup';
import type { Child } from '@/domain/family/child';
import { database, write } from './database';
import { avatarRef, childRef, newChild, saveAvatar } from './family-repository';
import { eventsRef, stored, toEventList, type Place } from './record-repository';

/** Lê tudo do servidor: a cópia do aparelho pode estar incompleta. */
export async function readEverything(familyId: string, children: readonly Child[]) {
  let unreadable = 0;
  const result: ExportedChild[] = [];
  for (const { id, name, birthDate, dueDate, sexForCurves, sleepSettings } of children) {
    const [events, avatar] = await Promise.all([
      getDocsFromServer(query(eventsRef({ familyId, childId: id }), orderBy('startAt'))),
      getDocFromServer(avatarRef(familyId, id)),
    ]);
    const list = toEventList(events);
    unreadable += list.unreadable;
    const photo: unknown = avatar.get('dataUrl');
    result.push({
      id,
      details: { name, birthDate, dueDate, sexForCurves },
      sleepSettings,
      photo: typeof photo === 'string' ? photo : null,
      events: list.events,
    });
  }
  return { children: result, unreadable };
}

export async function readEventIds(place: Place): Promise<Set<string>> {
  const { docs } = await getDocsFromServer(eventsRef(place));
  return new Set(docs.map(({ id }) => id));
}

const BATCH = 200;

/**
 * Acrescenta só o que falta, com os identificadores originais: repetir não duplica.
 * As regras não deixam gravar em nome de outra pessoa, então quem restaura vira o autor.
 */
export async function restore(
  uid: string,
  familyId: string,
  timeZone: string,
  plans: readonly RestorePlan[],
  onProgress: (saved: number) => void,
) {
  for (const { child, isNew, missing } of plans) {
    if (isNew) {
      const { sleepSettings } = child;
      const data = { ...newChild(uid, child.details), ...(sleepSettings && { sleepSettings }) };
      await write(setDoc(childRef(familyId, child.id), data));
      if (child.photo) await saveAvatar(uid, familyId, child.id, child.photo);
    }
    for (let start = 0; start < missing.length; start += BATCH) {
      const part = missing.slice(start, start + BATCH);
      const batch = writeBatch(database());
      for (const event of part) {
        batch.set(doc(eventsRef({ familyId, childId: child.id }), event.id), {
          type: event.type,
          ...stored(event),
          timeZone,
          createdBy: uid,
          createdAt: Timestamp.fromMillis(event.createdAt),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
          schemaVersion: 1,
        });
      }
      await write(batch.commit());
      onProgress(part.length);
    }
  }
}
