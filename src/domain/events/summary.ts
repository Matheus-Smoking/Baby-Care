import { sideTotals } from '../feeding/nursing';
import { asleepIntervals, runningSleep } from '../sleep/sleep';
import { addDays, civilDateAt, type CivilDate } from '../time/civil-date';
import { MINUTE, minuteOfDay, overlap, startOfDay, type Interval } from '../time/clock';
import { isType, type BabyEvent, type SleepTimer } from './event';

export const dayInterval = (date: CivilDate, timeZone: string): Interval => ({
  startAt: startOfDay(date, timeZone),
  endAt: startOfDay(addDays(date, 1), timeZone),
});

/** Trechos dormidos dentro do dia, com o sono em andamento e sem contar sobreposição em dobro. */
export function asleepWithin(
  day: Interval,
  events: readonly BabyEvent[],
  timer: SleepTimer | null,
  now: number,
): Interval[] {
  const parts = [
    ...events.filter(isType('sleep')).flatMap(asleepIntervals),
    ...(timer ? asleepIntervals(runningSleep(timer, now)) : []),
  ]
    .filter((part) => overlap(part, day) > 0)
    .map((part) => ({
      startAt: Math.max(part.startAt, day.startAt),
      endAt: Math.min(part.endAt, day.endAt),
    }))
    .sort((a, b) => a.startAt - b.startAt);
  const merged: Interval[] = [];
  for (const part of parts) {
    const last = merged.at(-1);
    if (last && part.startAt <= last.endAt) last.endAt = Math.max(last.endAt, part.endAt);
    else merged.push(part);
  }
  return merged;
}

export interface DayTotals {
  asleep: number;
  naps: number;
  nursings: number;
  nursingTime: number;
  bottles: number;
  bottleMl: number;
  meals: number;
  changes: number;
  pee: number;
  poop: number;
  /** Leite retirado: nunca entra no que a criança tomou. */
  pumpings: number;
  pumpedMl: number;
  tummyTime: number;
  potties: number;
}

/** Vezes em que se alimentou, de qualquer forma. */
export const feedCount = ({ nursings, bottles, meals }: DayTotals) => nursings + bottles + meals;

/** Minutos de sono são repartidos entre os dias; contagens pertencem ao dia em que começaram. */
export function dayTotals(
  date: CivilDate,
  timeZone: string,
  events: readonly BabyEvent[],
  timer: SleepTimer | null,
  now: number,
): DayTotals {
  const day = dayInterval(date, timeZone);
  const totals: DayTotals = {
    asleep: asleepWithin(day, events, timer, now).reduce((s, p) => s + p.endAt - p.startAt, 0),
    naps: 0,
    nursings: 0,
    nursingTime: 0,
    bottles: 0,
    bottleMl: 0,
    meals: 0,
    changes: 0,
    pee: 0,
    poop: 0,
    pumpings: 0,
    pumpedMl: 0,
    tummyTime: 0,
    potties: 0,
  };
  for (const event of events) {
    if (event.startAt < day.startAt || event.startAt >= day.endAt) continue;
    switch (event.type) {
      case 'sleep':
        if (event.data.kind === 'nap') totals.naps += 1;
        break;
      case 'nursing':
        totals.nursings += 1;
        totals.nursingTime += sideTotals(event.data.segments).total;
        break;
      case 'bottle':
        totals.bottles += 1;
        totals.bottleMl += event.data.amountMl;
        break;
      case 'solids':
        totals.meals += 1;
        break;
      case 'diaper':
        totals.changes += 1;
        if (event.data.pee) totals.pee += 1;
        if (event.data.poop) totals.poop += 1;
        break;
      case 'pumping':
        totals.pumpings += 1;
        totals.pumpedMl += event.data.totalMl;
        break;
      case 'tummyTime':
        totals.tummyTime += event.endAt - event.startAt;
        break;
      case 'potty':
        totals.potties += 1;
    }
  }
  return totals;
}

/** Minutos do relógio para desenhar o dia. O fim do dia vira 1440. */
export const toDayMinutes = (part: Interval, day: Interval, timeZone: string) => ({
  start: minuteOfDay(part.startAt, timeZone),
  end: part.endAt >= day.endAt ? 1440 : minuteOfDay(part.endAt, timeZone),
});

/** Quando acordou pela última vez, entre os registros recentes. */
export const awakeSince = (events: readonly BabyEvent[]): number | null =>
  events
    .filter(isType('sleep'))
    .reduce<number | null>(
      (latest, { endAt }) => (latest === null || endAt > latest ? endAt : latest),
      null,
    );

// ---- Próxima alimentação

/** Peito seguido de mamadeira é uma alimentação só. */
const SAME_FEED = 30 * MINUTE;
const MIN_INTERVALS = 5;
const MAX_INTERVALS = 10;

export type NextFeed =
  | { kind: 'learning'; missing: number }
  /** Passou de dois intervalos: provavelmente faltam registros, e estimar enganaria. */
  | { kind: 'stale' }
  | { kind: 'estimate'; at: number; interval: number };

/** Mediana dos últimos intervalos entre o início das alimentações. */
export function nextFeed(events: readonly BabyEvent[], now: number): NextFeed {
  const feeds = events
    .filter((e) => e.type === 'nursing' || e.type === 'bottle')
    .map((e) => ({ startAt: e.startAt, endAt: e.endAt ?? e.startAt }))
    .sort((a, b) => a.startAt - b.startAt);
  const starts: number[] = [];
  let lastEnd = -Infinity;
  for (const feed of feeds) {
    if (feed.startAt - lastEnd >= SAME_FEED) starts.push(feed.startAt);
    lastEnd = Math.max(lastEnd, feed.endAt);
  }
  const intervals = starts.slice(1).map((at, i) => at - (starts[i] ?? at));
  const last = starts.at(-1);
  if (last === undefined || intervals.length < MIN_INTERVALS)
    return { kind: 'learning', missing: MIN_INTERVALS + 1 - starts.length };
  const recent = intervals.slice(-MAX_INTERVALS).sort((a, b) => a - b);
  const middle = recent.length / 2;
  const interval = ((recent[Math.ceil(middle) - 1] ?? 0) + (recent[Math.floor(middle)] ?? 0)) / 2;
  if (now - last > 2 * interval) return { kind: 'stale' };
  return { kind: 'estimate', at: last + interval, interval };
}

/** Volume bem acima do que a família costuma registrar: provável erro de digitação. */
export function isUnusualAmount(amountMl: number, events: readonly BabyEvent[], ownId?: string) {
  const recent = events.filter(isType('bottle')).filter((e) => e.id !== ownId);
  if (recent.length < 3) return amountMl > 300;
  return amountMl > 1.5 * Math.max(...recent.map((e) => e.data.amountMl));
}

export const eventsOn = (date: CivilDate, timeZone: string, events: readonly BabyEvent[]) =>
  events
    .filter((e) => civilDateAt(e.startAt, timeZone) === date)
    .sort((a, b) => b.startAt - a.startAt);
