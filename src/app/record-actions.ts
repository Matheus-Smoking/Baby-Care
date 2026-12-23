import { removePhoto, savePhoto } from '@/data/family-repository';
import {
  addRecord,
  deleteRecord,
  discardTimer,
  finishTimer,
  restoreRecord,
  resumeTimer,
  startTimer,
  updateRecord,
  updateTimer,
  type RecordScope,
} from '@/data/record-repository';
import type {
  BabyEvent,
  BabyRecord,
  EventType,
  NursingTimer,
  RecordOf,
  Side,
  SleepKind,
  SleepTimer,
} from '@/domain/events/event';
import { nurseOn, pauseNursing } from '@/domain/feeding/nursing';
import type { NightPeriod } from '@/domain/sleep/settings';
import { openWaking, suggestKind } from '@/domain/sleep/sleep';
import { addDays, civilDateAt } from '@/domain/time/civil-date';
import type { Save } from './use-save';

const NOT_SAVED =
  'O registro foi recusado e o cronômetro voltou. Confira se a hora do aparelho está certa.';
const MOVED = 'Não deu para desfazer: outro cronômetro já começou. O registro continua salvo.';
const TAKEN = 'Outra pessoa da família já tinha iniciado. Mostrando o cronômetro dela.';

const NEW_TYPES: readonly EventType[] = ['solids', 'measurement', 'temperature', 'medicine'];
export const RULES_NEEDED =
  'O banco recusou o registro. As regras novas do Firestore podem não ter sido publicadas.';

/** Tudo o que se faz com registros, com aviso e desfazer. Reúne domínio, dados e mensagens. */
export function recordActions(scope: RecordScope, save: Save, night: NightPeriod) {
  const { timeZone } = scope;

  const saved = ({ startAt }: BabyRecord) => {
    const today = civilDateAt(Date.now(), timeZone);
    return civilDateAt(startAt, timeZone) < addDays(today, -1)
      ? 'Registro salvo. Ele está no Histórico, na data dele.'
      : 'Registro salvo';
  };
  /** Tipos da versão 0.6 dependem das regras novas do banco. */
  const refusedFor = ({ type }: BabyRecord) =>
    NEW_TYPES.includes(type) ? { refused: RULES_NEEDED } : {};
  const mealPhoto = (id: string) => `e-${id}`;
  const photoSaved = (id: string, photo: string) =>
    save(savePhoto(scope.uid, scope.familyId, scope.childId, mealPhoto(id), photo), {
      refused: 'A foto não foi aceita. O registro continua sem ela.',
    });
  const photoRemoved = (id: string) =>
    save(removePhoto(scope.familyId, scope.childId, mealPhoto(id)));

  return {
    add(record: BabyRecord) {
      const { id, saved: write } = addRecord(scope, record, Date.now());
      save(write, {
        message: saved(record),
        undo: () => save(deleteRecord(scope, id)),
        ...refusedFor(record),
      });
    },
    update(event: BabyEvent, record: BabyRecord) {
      save(updateRecord(scope, event.id, record), {
        message: saved(record),
        ...refusedFor(record),
      });
    },
    remove(event: BabyEvent) {
      save(deleteRecord(scope, event.id), {
        message: 'Registro excluído',
        undo: () => save(restoreRecord(scope, event)),
      });
    },

    addMeal(record: RecordOf<'solids'>, photo: string | null) {
      const { id, saved: write } = addRecord(scope, record, Date.now());
      if (photo) photoSaved(id, photo);
      save(write, {
        message: saved(record),
        undo: () => {
          save(deleteRecord(scope, id));
          if (photo) photoRemoved(id);
        },
        ...refusedFor(record),
      });
    },
    updateMeal(
      { id }: BabyEvent<'solids'>,
      record: RecordOf<'solids'>,
      before: string | null,
      photo: string | null,
    ) {
      if (photo && photo !== before) photoSaved(id, photo);
      else if (!photo && before) photoRemoved(id);
      save(updateRecord(scope, id, record), { message: saved(record), ...refusedFor(record) });
    },
    removeMeal(event: BabyEvent<'solids'>, photo: string | null) {
      save(deleteRecord(scope, event.id), {
        message: 'Registro excluído',
        undo: () => {
          const data = { ...event.data, photo: photo !== null };
          save(restoreRecord(scope, { ...event, data }));
          if (photo) photoSaved(event.id, photo);
        },
      });
      if (event.data.photo) photoRemoved(event.id);
    },

    startSleep() {
      const now = Date.now();
      const kind = suggestKind(now, timeZone, night);
      save(startTimer(scope, 'sleep', now, { kind, kindSource: 'auto', wakings: {} }), {
        message: 'Sono iniciado',
        refused: TAKEN,
      });
    },
    adjustSleep(timer: SleepTimer, startAt: number, kind: SleepKind) {
      const chosen = kind !== timer.data.kind || timer.data.kindSource === 'user';
      save(
        updateTimer(scope, 'sleep', timer, {
          startAt,
          data: { ...timer.data, kind, kindSource: chosen ? 'user' : 'auto' },
        }),
        { message: 'Sono ajustado' },
      );
    },
    startWaking(timer: SleepTimer) {
      if (openWaking(timer)) return;
      const wakings = {
        ...timer.data.wakings,
        [crypto.randomUUID()]: { startAt: Date.now(), endAt: null },
      };
      save(updateTimer(scope, 'sleep', timer, { data: { ...timer.data, wakings } }));
    },
    endWaking(timer: SleepTimer) {
      const open = openWaking(timer);
      if (!open) return;
      const [id, waking] = open;
      const endAt = Math.max(Date.now(), waking.startAt);
      const wakings = { ...timer.data.wakings, [id]: { ...waking, endAt } };
      save(updateTimer(scope, 'sleep', timer, { data: { ...timer.data, wakings } }));
    },
    finishSleep(timer: SleepTimer, record: RecordOf<'sleep'>) {
      save(finishTimer(scope, timer, record), {
        message: 'Sono salvo',
        undo: () => save(resumeTimer(scope, 'sleep', timer), { refused: MOVED }),
        refused: NOT_SAVED,
      });
    },

    startNursing(side: Side) {
      const now = Date.now();
      save(startTimer(scope, 'nursing', now, { segments: nurseOn([], side, now) }), {
        message: 'Mamada iniciada',
        refused: TAKEN,
      });
    },
    nurseOn(timer: NursingTimer, side: Side) {
      const segments = nurseOn(timer.data.segments, side, Date.now());
      save(updateTimer(scope, 'nursing', timer, { data: { segments } }));
    },
    pauseNursing(timer: NursingTimer) {
      const segments = pauseNursing(timer.data.segments, Date.now());
      if (segments.length > 0) save(updateTimer(scope, 'nursing', timer, { data: { segments } }));
    },
    finishNursing(timer: NursingTimer, record: RecordOf<'nursing'>) {
      save(finishTimer(scope, timer, record), {
        message: 'Mamada salva',
        undo: () => save(resumeTimer(scope, 'nursing', timer), { refused: MOVED }),
        refused: NOT_SAVED,
      });
    },

    discard(kind: 'sleep' | 'nursing', timer: { eventId: string }) {
      save(discardTimer(scope, kind, timer), { message: 'Cronômetro descartado, sem registro' });
    },
  };
}
export type RecordActions = ReturnType<typeof recordActions>;
