import type { BabyEvent } from '../events/event';
import { asleepWithin, dayInterval } from '../events/summary';
import { addDays, civilDateAt, type CivilDate } from '../time/civil-date';
import { HOUR } from '../time/clock';
import { asleepIntervals } from './sleep';

export interface SleepDay {
  date: CivilDate;
  /** `null`: nenhum sono registrado. É ausência de registro, e não zero. */
  asleep: number | null;
  naps: number;
}
export interface SleepStats {
  days: SleepDay[];
  /** Médias só dos dias com registro. */
  recordedDays: number;
  total: number;
  asleepPerDay: number | null;
  napsPerDay: number | null;
  nights: number;
  asleepPerNight: number | null;
  wakingsPerNight: number | null;
  longestStretch: number | null;
}

const per = (sum: number, count: number) => (count > 0 ? sum / count : null);

/** Dias completos antes de hoje: o dia parcial puxaria as médias para baixo. */
export function sleepStats(
  sleeps: readonly BabyEvent<'sleep'>[],
  today: CivilDate,
  timeZone: string,
  length = 7,
): SleepStats {
  const dates = Array.from({ length }, (_, i) => addDays(today, i - length));
  const days = dates.map((date): SleepDay => {
    const day = dayInterval(date, timeZone);
    const parts = asleepWithin(day, sleeps, null, 0);
    return {
      date,
      asleep: parts.length > 0 ? parts.reduce((s, p) => s + p.endAt - p.startAt, 0) : null,
      naps: sleeps.filter(
        ({ data, startAt }) => data.kind === 'nap' && startAt >= day.startAt && startAt < day.endAt,
      ).length,
    };
  });
  const recorded = days.filter(({ asleep }) => asleep !== null);
  const total = recorded.reduce((sum, { asleep }) => sum + (asleep ?? 0), 0);

  // A noite pertence ao dia em que a pessoa a chamaria: dormir às 00:30 ainda é a noite de ontem.
  const nights = new Map<CivilDate, BabyEvent<'sleep'>[]>();
  for (const sleep of sleeps) {
    const date = civilDateAt(sleep.startAt - 12 * HOUR, timeZone);
    if (sleep.data.kind === 'night' && dates.includes(date))
      nights.set(date, [...(nights.get(date) ?? []), sleep]);
  }
  let nightSleep = 0;
  let wakings = 0;
  let longest = 0;
  for (const parts of nights.values()) {
    const stretches = parts.flatMap(asleepIntervals);
    // Noite registrada em pedaços: cada retomada também foi um despertar.
    wakings += parts.reduce((sum, p) => sum + Object.keys(p.data.wakings).length, parts.length - 1);
    for (const { startAt, endAt } of stretches) {
      nightSleep += endAt - startAt;
      longest = Math.max(longest, endAt - startAt);
    }
  }
  return {
    days,
    recordedDays: recorded.length,
    total,
    asleepPerDay: per(total, recorded.length),
    napsPerDay: per(
      recorded.reduce((sum, { naps }) => sum + naps, 0),
      recorded.length,
    ),
    nights: nights.size,
    asleepPerNight: per(nightSleep, nights.size),
    wakingsPerNight: per(wakings, nights.size),
    longestStretch: longest || null,
  };
}
