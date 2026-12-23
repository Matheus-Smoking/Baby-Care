import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  milestoneSchema,
  type Milestone,
  type MilestoneRecord,
} from '@/domain/milestones/milestones';
import { write } from './database';
import { childRef } from './family-repository';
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

export const addMilestone = (uid: string, place: Place, id: string, record: MilestoneRecord) =>
  write(setDoc(doc(milestonesRef(place), id), newMilestone(uid, record)));

export const updateMilestone = (uid: string, place: Place, id: string, record: MilestoneRecord) =>
  write(
    updateDoc(doc(milestonesRef(place), id), {
      ...record,
      updatedBy: uid,
      updatedAt: serverTimestamp(),
    }),
  );

export const deleteMilestone = (place: Place, id: string) =>
  write(deleteDoc(doc(milestonesRef(place), id)));
