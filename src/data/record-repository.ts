import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import type { ZodType } from 'zod';
import {
  isType,
  nursingTimerSchema,
  plainTimerSchema,
  recordSchema,
  sleepTimerSchema,
  type BabyEvent,
  type BabyRecord,
  type EventType,
  type NursingTimer,
  type PlainTimer,
  type PlainTimerKind,
  type RecordOf,
  type SleepTimer,
} from '@/domain/events/event';
import { DAY } from '@/domain/time/clock';
import { database, readHistoryMark, saveHistoryMark, write } from './database';
import { mediaRef, stagePhoto, type PhotoChange } from './family-repository';
import { guarded, type Fail, type Next } from './observe';

/** Onde gravar e em nome de quem. */
export interface RecordScope {
  uid: string;
  familyId: string;
  childId: string;
  timeZone: string;
}
export type Place = Pick<RecordScope, 'familyId' | 'childId'>;

/** Teto de leituras por abertura. São cerca de 30 registros por dia, em 3 dias. */
const MAX_EVENTS = 300;

const childPath = ({ familyId, childId }: Place) =>
  ['families', familyId, 'children', childId] as const;
export const eventsRef = (place: Place) => collection(database(), ...childPath(place), 'events');
export const timersRef = (place: Place) => collection(database(), ...childPath(place), 'timers');

const millis = (value: unknown) =>
  value instanceof Timestamp ? Math.floor(value.toMillis()) : value;

/** Datas como milissegundos; a hora do servidor ainda pendente usa a do aparelho. */
function read(snapshot: DocumentSnapshot) {
  const data = snapshot.data({ serverTimestamps: 'estimate' }) ?? {};
  return {
    ...data,
    startAt: millis(data.startAt),
    endAt: millis(data.endAt),
    createdAt: millis(data.createdAt),
  };
}

export interface EventList {
  events: BabyEvent[];
  /** Registros que este aplicativo não conseguiu interpretar. */
  unreadable: number;
}

export function toEventList(snapshot: QuerySnapshot): EventList {
  const events: BabyEvent[] = [];
  let unreadable = 0;
  for (const document of snapshot.docs) {
    const data = read(document);
    const parsed = recordSchema.safeParse(data);
    const createdBy: unknown = document.get('createdBy');
    if (!parsed.success || typeof createdBy !== 'string') unreadable += 1;
    else {
      const createdAt = typeof data.createdAt === 'number' ? data.createdAt : parsed.data.startAt;
      events.push({ ...parsed.data, id: document.id, createdBy, createdAt });
    }
  }
  return { events, unreadable };
}

export const observeEvents = (place: Place, since: number, next: Next<EventList>, fail: Fail) =>
  onSnapshot(
    query(
      eventsRef(place),
      where('startAt', '>=', Timestamp.fromMillis(since)),
      orderBy('startAt', 'desc'),
      limit(MAX_EVENTS),
    ),
    guarded(toEventList, next, fail),
    fail,
  );

/** Teto por dia lido, com folga sobre os cerca de 30 esperados. */
const MAX_PER_DAY = 60;

/**
 * Registros de `since` até `until`, exclusive. Mudam pouco: o servidor é lido uma vez por dia e
 * aparelho, e depois basta a cópia local, que já traz o que for editado aqui.
 */
export function observeHistory(
  { familyId, childId }: Place,
  since: number,
  until: number,
  /** Cada uso tem período próprio e a sua marca. */
  use: string,
  next: Next<EventList>,
  fail: Fail,
) {
  const source = query(
    eventsRef({ familyId, childId }),
    where('startAt', '>=', Timestamp.fromMillis(since)),
    where('startAt', '<', Timestamp.fromMillis(until)),
    orderBy('startAt', 'desc'),
    limit(Math.ceil((until - since) / DAY) * MAX_PER_DAY),
  );
  const mark = `${childId}:${use}`;
  const [day, count] = (readHistoryMark(mark) ?? '').split(':');
  let stop: () => void = () => undefined;
  let stopped = false;
  const fromServer = () => {
    stop = onSnapshot(
      source,
      { includeMetadataChanges: true },
      guarded(
        (snapshot: QuerySnapshot) => {
          if (!snapshot.metadata.fromCache) saveHistoryMark(mark, `${since}:${snapshot.size}`);
          return toEventList(snapshot);
        },
        next,
        fail,
      ),
      fail,
    );
  };
  // Lido vazio também busca de novo: custa pouco, e outra pessoa pode ter registrado o passado.
  if (day !== String(since) || count === '0') fromServer();
  else {
    let checked = false;
    stop = onSnapshot(
      source,
      { source: 'cache' },
      (snapshot) => {
        // A cópia pode ter sido descartada: com menos registros que na última leitura, busca de novo.
        if (!checked && snapshot.size < Number(count)) {
          stop();
          if (!stopped) fromServer();
          return;
        }
        checked = true;
        guarded(toEventList, next, fail)(snapshot);
      },
      fail,
    );
  }
  return () => {
    stopped = true;
    stop();
  };
}

/** Página do histórico, do mais recente ao mais antigo. `complete`: não há mais nada no período. */
export const observePeriod = (
  place: Place,
  since: number,
  until: number,
  size: number,
  next: Next<EventList & { complete: boolean }>,
  fail: Fail,
) =>
  onSnapshot(
    query(
      eventsRef(place),
      where('startAt', '>=', Timestamp.fromMillis(since)),
      where('startAt', '<', Timestamp.fromMillis(until)),
      orderBy('startAt', 'desc'),
      limit(size),
    ),
    guarded(
      (snapshot: QuerySnapshot) => ({
        ...toEventList(snapshot),
        complete: snapshot.size < size,
      }),
      next,
      fail,
    ),
    fail,
  );

const MAX_OF_TYPE = 1500;

/** Todos de um tipo pouco frequente. Só igualdade: não precisa de índice composto. */
export const observeType = <T extends EventType>(
  place: Place,
  type: T,
  next: Next<{ events: BabyEvent<T>[]; unreadable: number }>,
  fail: Fail,
) =>
  onSnapshot(
    query(eventsRef(place), where('type', '==', type), limit(MAX_OF_TYPE)),
    guarded(
      (snapshot: QuerySnapshot) => {
        const { events, unreadable } = toEventList(snapshot);
        return { unreadable, events: events.filter(isType(type)) };
      },
      next,
      fail,
    ),
    fail,
  );

export type TimerKind = 'sleep' | 'nursing' | PlainTimerKind;
/** Cronômetro ligado que não dá para interpretar: a única saída é descartá-lo. */
export interface BrokenTimer {
  kind: TimerKind;
  eventId: string;
}
export interface Timers {
  sleep: SleepTimer | null;
  nursing: NursingTimer | null;
  pumping: PlainTimer | null;
  tummyTime: PlainTimer | null;
  contraction: PlainTimer | null;
  broken: BrokenTimer[];
}

export const observeTimers = (place: Place, next: Next<Timers>, fail: Fail) =>
  onSnapshot(
    timersRef(place),
    guarded(
      (snapshot: QuerySnapshot): Timers => {
        const broken: BrokenTimer[] = [];
        const find = <T>(kind: TimerKind, schema: ZodType<T>): T | null => {
          const found = snapshot.docs.find(({ id }) => id === kind);
          if (found?.get('active') !== true) return null;
          const parsed = schema.safeParse(read(found));
          if (parsed.success) return parsed.data;
          broken.push({ kind, eventId: String(found.get('eventId')) });
          return null;
        };
        return {
          sleep: find('sleep', sleepTimerSchema),
          nursing: find('nursing', nursingTimerSchema),
          pumping: find('pumping', plainTimerSchema),
          tummyTime: find('tummyTime', plainTimerSchema),
          contraction: find('contraction', plainTimerSchema),
          broken,
        };
      },
      next,
      fail,
    ),
    fail,
  );

const audit = (uid: string) => ({ updatedBy: uid, updatedAt: serverTimestamp() });

export const stored = ({ startAt, endAt, note, data }: BabyRecord) => ({
  startAt: Timestamp.fromMillis(startAt),
  endAt: endAt === null ? null : Timestamp.fromMillis(endAt),
  note,
  data,
});

interface Authorship {
  createdBy: string;
  createdAt: number;
}

const created = (
  { uid, timeZone }: RecordScope,
  record: BabyRecord,
  { createdBy, createdAt }: Authorship,
) => ({
  type: record.type,
  ...stored(record),
  timeZone,
  createdBy,
  createdAt: Timestamp.fromMillis(createdAt),
  ...audit(uid),
  schemaVersion: 1,
});

const put = (scope: RecordScope, id: string, record: BabyRecord, authorship: Authorship) =>
  write(setDoc(doc(eventsRef(scope), id), created(scope, record, authorship)));

export function addRecord(scope: RecordScope, record: BabyRecord, now: number) {
  const { id } = doc(eventsRef(scope));
  return { id, saved: put(scope, id, record, { createdBy: scope.uid, createdAt: now }) };
}

export const updateRecord = ({ uid, ...place }: RecordScope, id: string, record: BabyRecord) =>
  write(updateDoc(doc(eventsRef(place), id), { ...stored(record), ...audit(uid) }));

export const deleteRecord = (place: Place, id: string) =>
  write(deleteDoc(doc(eventsRef(place), id)));

/** Desfaz a exclusão com o mesmo identificador. Quem recria passa a ser o autor. */
export const restoreRecord = (scope: RecordScope, { id, createdAt, ...record }: BabyEvent) =>
  put(scope, id, record, { createdBy: scope.uid, createdAt });

// ---- Refeições, que podem ter foto

export const mealPhoto = (id: string) => `e-${id}`;

function putMeal(
  scope: RecordScope,
  id: string,
  record: RecordOf<'solids'>,
  photo: string | null,
  authorship: Authorship,
) {
  const batch = writeBatch(database());
  batch.set(doc(eventsRef(scope), id), created(scope, record, authorship));
  stagePhoto(batch, scope.uid, scope, mealPhoto(id), photo ?? undefined);
  return write(batch.commit());
}

export function addMeal(
  scope: RecordScope,
  record: RecordOf<'solids'>,
  photo: string | null,
  now: number,
) {
  const { id } = doc(eventsRef(scope));
  return { id, saved: putMeal(scope, id, record, photo, { createdBy: scope.uid, createdAt: now }) };
}

export function updateMeal(
  scope: RecordScope,
  id: string,
  record: RecordOf<'solids'>,
  photo: PhotoChange,
) {
  const { data: _data, ...rest } = stored(record);
  const batch = writeBatch(database());
  // Sem mexer na foto, o campo fica como está: outra pessoa pode ter acabado de incluir uma.
  batch.update(doc(eventsRef(scope), id), {
    ...rest,
    'data.foods': record.data.foods,
    'data.symptoms': record.data.symptoms,
    ...(photo === undefined ? {} : { 'data.photo': photo !== null }),
    ...audit(scope.uid),
  });
  stagePhoto(batch, scope.uid, scope, mealPhoto(id), photo);
  return write(batch.commit());
}

export function deleteMeal(place: Place, id: string) {
  const batch = writeBatch(database());
  batch.delete(doc(eventsRef(place), id));
  batch.delete(mediaRef(place.familyId, place.childId, mealPhoto(id)));
  return write(batch.commit());
}

export const restoreMeal = (
  scope: RecordScope,
  { id, createdAt, ...meal }: BabyEvent<'solids'>,
  photo: string | null,
) =>
  putMeal(scope, id, { ...meal, data: { ...meal.data, photo: photo !== null } }, photo, {
    createdBy: scope.uid,
    createdAt,
  });

// ---- Cronômetros

type TimerData<K extends TimerKind> = NonNullable<Timers[K]>['data'];

export const startTimer = <K extends TimerKind>(
  { uid, timeZone, ...place }: RecordScope,
  kind: K,
  startAt: number,
  data: TimerData<K>,
) =>
  write(
    setDoc(doc(timersRef(place), kind), {
      eventId: doc(eventsRef(place)).id,
      active: true,
      startAt: Timestamp.fromMillis(startAt),
      timeZone,
      data,
      createdBy: uid,
      createdAt: Timestamp.fromMillis(startAt),
      ...audit(uid),
      schemaVersion: 1,
    }),
  );

export const updateTimer = <K extends TimerKind>(
  { uid, ...place }: RecordScope,
  kind: K,
  { eventId }: { eventId: string },
  changes: { startAt?: number; data: TimerData<K> },
) =>
  write(
    updateDoc(doc(timersRef(place), kind), {
      // Se outra pessoa já iniciou o próximo, a alteração atrasada é recusada em vez de misturada.
      eventId,
      ...(changes.startAt === undefined ? {} : { startAt: Timestamp.fromMillis(changes.startAt) }),
      data: changes.data,
      ...audit(uid),
    }),
  );

const setActive = (
  { uid, ...place }: RecordScope,
  kind: TimerKind,
  timer: { eventId: string },
  active: boolean,
) =>
  write(updateDoc(doc(timersRef(place), kind), { eventId: timer.eventId, active, ...audit(uid) }));

/** Descarta sem gerar registro. */
export const discardTimer = (scope: RecordScope, kind: TimerKind, timer: { eventId: string }) =>
  setActive(scope, kind, timer, false);

/**
 * Grava o registro e só depois desliga o cronômetro, em separado de propósito: se outra pessoa
 * já tiver iniciado o próximo, desligar é recusado, mas este registro não se perde.
 * Se o registro for recusado, o cronômetro volta a contar.
 */
export function finishTimer(
  scope: RecordScope,
  timer: SleepTimer | NursingTimer | PlainTimer,
  record: BabyRecord & { type: TimerKind },
) {
  const saved = put(scope, timer.eventId, record, timer);
  const ignore = () => undefined;
  setActive(scope, record.type, timer, false).catch(ignore);
  saved.catch(() => setActive(scope, record.type, timer, true).catch(ignore));
  return saved;
}

/** Desfaz o encerramento, tudo ou nada: apaga o registro e volta a contar do mesmo início. */
export function resumeTimer(
  { uid, ...place }: RecordScope,
  kind: TimerKind,
  { eventId }: { eventId: string },
) {
  const batch = writeBatch(database());
  batch.delete(doc(eventsRef(place), eventId));
  batch.update(doc(timersRef(place), kind), { eventId, active: true, ...audit(uid) });
  return write(batch.commit());
}
