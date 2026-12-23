import {
  collection,
  doc,
  getDocsFromServer,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';
import type { ExportedChild, RestorePlan } from '@/domain/backup/backup';
import type { BabyRecord } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import { database, write } from './database';
import { childRef, newChild, savePhoto, updateChildSettings } from './family-repository';
import { milestonesRef, newMilestone, toMilestoneList } from './milestone-repository';
import { eventsRef, stored, toEventList, type Place } from './record-repository';

/** Lê tudo do servidor: a cópia do aparelho pode estar incompleta. */
export async function readEverything(familyId: string, children: readonly Child[]) {
  let unreadable = 0;
  const result: ExportedChild[] = [];
  for (const child of children) {
    const { id, name, birthDate, dueDate, sexForCurves, sleepSettings, careSettings } = child;
    const { routine, sleepPlan } = child;
    const place = { familyId, childId: id };
    const [events, milestones, media] = await Promise.all([
      getDocsFromServer(query(eventsRef(place), orderBy('startAt'))),
      getDocsFromServer(milestonesRef(place)),
      getDocsFromServer(collection(childRef(familyId, id), 'media')),
    ]);
    const list = toEventList(events);
    const achieved = toMilestoneList(milestones);
    unreadable += list.unreadable + achieved.unreadable;
    const photos: Record<string, string> = {};
    for (const document of media.docs) {
      const dataUrl: unknown = document.get('dataUrl');
      if (typeof dataUrl === 'string') photos[document.id] = dataUrl;
    }
    const { avatar = null, ...others } = photos;
    result.push({
      id,
      details: { name, birthDate, dueDate, sexForCurves },
      sleepSettings,
      careSettings,
      routine,
      sleepPlan,
      photo: avatar,
      events: list.events,
      milestones: achieved.milestones,
      photos: others,
    });
  }
  return { children: result, unreadable };
}

/** Identificadores que já existem; os das conquistas levam `m-` na frente. */
export async function readEventIds(place: Place): Promise<Set<string>> {
  const [events, milestones] = await Promise.all([
    getDocsFromServer(eventsRef(place)),
    getDocsFromServer(milestonesRef(place)),
  ]);
  return new Set([
    ...events.docs.map(({ id }) => id),
    ...milestones.docs.map(({ id }) => `m-${id}`),
  ]);
}

const BATCH = 200;

const hasPhoto = (event: BabyRecord) => event.type === 'solids' && event.data.photo;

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
  for (const { child, isNew, missing, missingMilestones } of plans) {
    const place = { familyId, childId: child.id };
    if (isNew) {
      const { sleepSettings, careSettings, routine, sleepPlan } = child;
      const data = {
        ...newChild(uid, child.details),
        ...(sleepSettings && { sleepSettings }),
        ...(careSettings && { careSettings }),
      };
      await write(setDoc(childRef(familyId, child.id), data));
      // Em dois pedidos: todos os ajustes num só passariam do limite das regras.
      if (routine ?? sleepPlan)
        await updateChildSettings(uid, familyId, child.id, { routine, sleepPlan });
      if (child.photo) await savePhoto(uid, familyId, child.id, 'avatar', child.photo);
    }
    // As fotos vão antes: se parar no meio, repetir a restauração ainda encontra o que falta.
    const names = [
      ...missing.filter(hasPhoto).map(({ id }) => `e-${id}`),
      ...missingMilestones.filter(({ photo }) => photo).map(({ id }) => `m-${id}`),
    ];
    for (const name of names) {
      const photo = child.photos[name];
      if (photo) await savePhoto(uid, familyId, child.id, name, photo);
    }
    for (let start = 0; start < missing.length; start += BATCH) {
      const part = missing.slice(start, start + BATCH);
      const batch = writeBatch(database());
      for (const event of part) {
        batch.set(doc(eventsRef(place), event.id), {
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
    if (missingMilestones.length > 0) {
      const batch = writeBatch(database());
      for (const { id, ...record } of missingMilestones)
        batch.set(doc(milestonesRef(place), id), newMilestone(uid, record));
      await write(batch.commit());
      onProgress(missingMilestones.length);
    }
  }
}
