import { isType, type BabyEvent } from '../events/event';
import { dayTotals, feedCount, type DayTotals } from '../events/summary';
import { sleepStats, type SleepStats } from '../sleep/stats';
import { addDays, type CivilDate } from '../time/civil-date';
import { datesOf } from '../time/period';

export const REPORT_DAYS = [7, 14, 30] as const;
export type ReportDays = (typeof REPORT_DAYS)[number];

export interface ReportDay {
  date: CivilDate;
  totals: DayTotals;
}
/** Dias com registro de cada categoria: a base das médias e a cobertura mostrada. */
export interface Coverage {
  sleep: number;
  feeding: number;
  diaper: number;
}
export interface PeriodReport {
  days: ReportDay[];
  coverage: Coverage;
  sleep: SleepStats;
  /** Médias por dia com registro da categoria. `null` sem nenhum. */
  feedsPerDay: number | null;
  nursingPerDay: number | null;
  bottleMlPerDay: number | null;
  mealsPerDay: number | null;
  changesPerDay: number | null;
  peePerDay: number | null;
  poopPerDay: number | null;
  /** Médias só dos dias em que houve o registro. */
  pumping: { days: number; mlPerDay: number | null; timesPerDay: number | null };
  tummy: { days: number; perDay: number | null };
}

function reportOf(
  events: readonly BabyEvent[],
  before: CivilDate,
  length: number,
  timeZone: string,
): PeriodReport {
  const dates = datesOf({ first: addDays(before, -length), last: addDays(before, -1) });
  const days = dates.map((date) => ({
    date,
    totals: dayTotals(date, timeZone, events, null, 0),
  }));
  const sleep = sleepStats(events.filter(isType('sleep')), before, timeZone, length);
  const average = (has: (t: DayTotals) => boolean, value: (t: DayTotals) => number) => {
    const found = days.filter(({ totals }) => has(totals));
    return found.length > 0
      ? found.reduce((sum, { totals }) => sum + value(totals), 0) / found.length
      : null;
  };
  const fed = (t: DayTotals) => feedCount(t) > 0;
  const changed = (t: DayTotals) => t.changes > 0;
  const pumped = (t: DayTotals) => t.pumpings > 0;
  const onTummy = (t: DayTotals) => t.tummyTime > 0;
  const daysWith = (has: (t: DayTotals) => boolean) =>
    days.filter(({ totals }) => has(totals)).length;
  return {
    days,
    sleep,
    coverage: {
      sleep: sleep.recordedDays,
      feeding: daysWith(fed),
      diaper: daysWith(changed),
    },
    feedsPerDay: average(fed, feedCount),
    nursingPerDay: average(fed, (t) => t.nursingTime),
    bottleMlPerDay: average(fed, (t) => t.bottleMl),
    mealsPerDay: average(fed, (t) => t.meals),
    changesPerDay: average(changed, (t) => t.changes),
    peePerDay: average(changed, (t) => t.pee),
    poopPerDay: average(changed, (t) => t.poop),
    pumping: {
      days: daysWith(pumped),
      mlPerDay: average(pumped, (t) => t.pumpedMl),
      timesPerDay: average(pumped, (t) => t.pumpings),
    },
    tummy: { days: daysWith(onTummy), perDay: average(onTummy, (t) => t.tummyTime) },
  };
}

/** Dias completos até ontem e o período anterior de mesma duração. */
export const compareReports = (
  events: readonly BabyEvent[],
  today: CivilDate,
  length: ReportDays,
  timeZone: string,
) => ({
  current: reportOf(events, today, length, timeZone),
  previous: reportOf(events, addDays(today, -length), length, timeZone),
});
