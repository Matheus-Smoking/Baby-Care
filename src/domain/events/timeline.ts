import type { CivilDate } from '../time/civil-date';
import { overlap } from '../time/clock';
import type { BabyEvent, EventType } from './event';
import { dayInterval } from './summary';

export interface DayEntry {
  event: BabyEvent;
  /** Começou na véspera: aparece nos dois dias, com aviso. */
  continued: boolean;
  /** Termina no dia seguinte. */
  continues: boolean;
}

/** Registros de um dia, do mais recente ao mais antigo, com os que atravessam a meia-noite. */
export function dayEntries(
  date: CivilDate,
  timeZone: string,
  events: readonly BabyEvent[],
  types: readonly EventType[],
): DayEntry[] {
  const day = dayInterval(date, timeZone);
  return events
    .filter(
      (e) =>
        (types.length === 0 || types.includes(e.type)) &&
        ((e.startAt >= day.startAt && e.startAt < day.endAt) ||
          (e.endAt !== null && overlap({ startAt: e.startAt, endAt: e.endAt }, day) > 0)),
    )
    .sort((a, b) => b.startAt - a.startAt)
    .map((event) => ({
      event,
      continued: event.startAt < day.startAt,
      continues: event.endAt !== null && event.endAt > day.endAt,
    }));
}
