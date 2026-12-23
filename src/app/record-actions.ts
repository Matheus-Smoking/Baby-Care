import type { PhotoChange } from '@/data/family-repository';
import {
  addMeal,
  addRecord,
  deleteMeal,
  deleteRecord,
  discardTimer,
  finishTimer,
  restoreMeal,
  restoreRecord,
  resumeTimer,
  startTimer,
  updateMeal,
  updateRecord,
  updateTimer,
  type RecordScope,
  type TimerKind,
} from '@/data/record-repository';
import { typeLabels } from '@/domain/events/describe';
import type {
  BabyEvent,
  BabyRecord,
  EventType,
  NursingTimer,
  PlainTimer,
  PlainTimerKind,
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

/** Tipos posteriores à versão 0.5. */
const NEW_TYPES: readonly EventType[] = [
  'solids',
  'measurement',
  'temperature',
  'medicine',
  'pumping',
  'tummyTime',
  'activity',
  'potty',
  'contraction',
];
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
  /** Eles dependem das regras novas do banco. */
  const refusedFor = ({ type }: BabyRecord) =>
    NEW_TYPES.includes(type) ? { refused: RULES_NEEDED } : {};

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
      const { id, saved: write } = addMeal(scope, record, photo, Date.now());
      save(write, {
        message: saved(record),
        undo: () => save(deleteMeal(scope, id)),
        ...refusedFor(record),
      });
    },
    updateMeal({ id }: BabyEvent<'solids'>, record: RecordOf<'solids'>, photo: PhotoChange) {
      save(updateMeal(scope, id, record, photo), {
        message: saved(record),
        ...refusedFor(record),
      });
    },
    removeMeal(event: BabyEvent<'solids'>, photo: string | null) {
      save(deleteMeal(scope, event.id), {
        message: 'Registro excluído',
        undo: () => save(restoreMeal(scope, event, photo)),
      });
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

    startPlain(kind: PlainTimerKind) {
      save(startTimer(scope, kind, Date.now(), {}), {
        message: `${typeLabels[kind]}: cronômetro iniciado`,
        // Também é o que acontece com as regras antigas; a tela mostra o cronômetro se houver um.
        refused:
          'Não deu para iniciar. Outra pessoa já iniciou, ou faltam as regras novas do banco.',
      });
    },
    finishPlain(timer: PlainTimer, record: RecordOf<PlainTimerKind>) {
      save(finishTimer(scope, timer, record), {
        message: 'Registro salvo',
        undo: () => save(resumeTimer(scope, record.type, timer), { refused: MOVED }),
        refused: NOT_SAVED,
      });
    },

    discard(kind: TimerKind, timer: { eventId: string }) {
      save(discardTimer(scope, kind, timer), { message: 'Cronômetro descartado, sem registro' });
    },
  };
}
export type RecordActions = ReturnType<typeof recordActions>;
