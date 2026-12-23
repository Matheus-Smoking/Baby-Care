import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  writeBatch,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  milestoneSchema,
  type Milestone,
  type MilestoneRecord,
} from '@/domain/milestones/milestones';
import { database, write } from './database';
import { childRef, stagePhoto, type PhotoChange } from './family-repository';
import { guarded, type Fail, type Next } from './observe';
import type { Place } from './record-repository';

export const milestonesRef = ({ familyId, childId }: Place) =>
  collection(childRef(familyId, childId), 'milestones');

export interface MilestoneList {
  milestones: Milestone[];
  unreadable: number;
}

export function toMilestoneList({ docs }: QuerySnapshot): MilestoneList {
  const milestones: Milestone[] = [];
  let unreadable = 0;
  for (const document of docs) {
    const parsed = milestoneSchema.safeParse(document.data());
    if (parsed.success) milestones.push({ ...parsed.data, id: document.id });
    else unreadable += 1;
  }
  return { milestones, unreadable };
}

export const observeMilestones = (place: Place, next: Next<MilestoneList>, fail: Fail) =>
  onSnapshot(milestonesRef(place), guarded(toMilestoneList, next, fail), fail);

export const newMilestoneId = (place: Place) => doc(milestonesRef(place)).id;

export const newMilestone = (uid: string, record: MilestoneRecord) => ({
  ...record,
  createdBy: uid,
  createdAt: serverTimestamp(),
  updatedBy: uid,
  updatedAt: serverTimestamp(),
  schemaVersion: 1,
});

const photoName = (id: string) => `m-${id}`;

export function addMilestone(
  uid: string,
  place: Place,
  id: string,
  record: MilestoneRecord,
  photo: string | null,
) {
  const batch = writeBatch(database());
  batch.set(doc(milestonesRef(place), id), newMilestone(uid, record));
  stagePhoto(batch, uid, place, photoName(id), photo ?? undefined);
  return write(batch.commit());
}

export function updateMilestone(
  uid: string,
  place: Place,
  id: string,
  { photo: _photo, ...record }: MilestoneRecord,
  photo: PhotoChange,
) {
  const batch = writeBatch(database());
  // Sem mexer na foto, o campo fica como está: outra pessoa pode ter acabado de incluir uma.
  batch.update(doc(milestonesRef(place), id), {
    ...record,
    ...(photo === undefined ? {} : { photo: photo !== null }),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  });
  stagePhoto(batch, uid, place, photoName(id), photo);
  return write(batch.commit());
}

export function deleteMilestone(uid: string, place: Place, id: string) {
  const batch = writeBatch(database());
  batch.delete(doc(milestonesRef(place), id));
  stagePhoto(batch, uid, place, photoName(id), null);
  return write(batch.commit());
}
