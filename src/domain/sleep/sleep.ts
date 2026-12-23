import type { SleepData, SleepKind, SleepTimer } from '../events/event';
import { addDays, civilDateAt } from '../time/civil-date';
import { fromLocal, HOUR, minuteOfDay, overlap, type Interval } from '../time/clock';
import { clockOf, DEFAULT_NIGHT, type NightPeriod } from './settings';

// Heurísticas próprias para separar soneca de noite; a pessoa sempre pode corrigir.
const LONG_ENOUGH = 2 * HOUR;

/** Sugestão ao iniciar, só pelo relógio: do começo da noite até 2 h antes do fim. */
export function suggestKind(
  startAt: number,
  timeZone: string,
  night: NightPeriod = DEFAULT_NIGHT,
): SleepKind {
  const minute = minuteOfDay(startAt, timeZone);
  return minute >= night.start || minute < night.end - 120 ? 'night' : 'nap';
}

/**
 * Noite: a maior parte no período noturno (padrão: 19h às 7h), e além disso com 2 h ou mais, ou iniciado das 22h às 6h.
 * Assim a soneca do começo da noite continua soneca.
 */
export function classifySleep(
  sleep: Interval,
  timeZone: string,
  night: NightPeriod = DEFAULT_NIGHT,
): SleepKind {
  const length = sleep.endAt - sleep.startAt;
  let atNight = 0;
  let date = addDays(civilDateAt(sleep.startAt, timeZone), -1);
  const last = civilDateAt(sleep.endAt, timeZone);
  for (; date <= last; date = addDays(date, 1)) {
    const startAt = fromLocal(`${date}T${clockOf(night.start)}`, timeZone);
    const endAt = fromLocal(`${addDays(date, 1)}T${clockOf(night.end)}`, timeZone);
    if (startAt !== null && endAt !== null) atNight += overlap(sleep, { startAt, endAt });
  }
  if (atNight * 2 <= length) return 'nap';
  const hour = minuteOfDay(sleep.startAt, timeZone) / 60;
  return length >= LONG_ENOUGH || hour >= 22 || hour < 6 ? 'night' : 'nap';
}

type SleepSpan = Interval & { data: Pick<SleepData, 'wakings'> };

/** Trechos realmente dormidos: o intervalo menos os despertares, mesmo sobrepostos. */
export function asleepIntervals({ startAt, endAt, data }: SleepSpan): Interval[] {
  const result: Interval[] = [];
  let cursor = startAt;
  for (const waking of Object.values(data.wakings).sort((a, b) => a.startAt - b.startAt)) {
    const wokeAt = Math.min(Math.max(waking.startAt, cursor), endAt);
    if (wokeAt > cursor) result.push({ startAt: cursor, endAt: wokeAt });
    cursor = Math.max(cursor, Math.min(waking.endAt, endAt));
  }
  if (endAt > cursor) result.push({ startAt: cursor, endAt });
  return result;
}

export const asleepTime = (sleep: SleepSpan) =>
  asleepIntervals(sleep).reduce((sum, part) => sum + part.endAt - part.startAt, 0);

export const openWaking = (timer: SleepTimer) =>
  Object.entries(timer.data.wakings).find(([, waking]) => waking.endAt === null);

/** Visão do cronômetro em andamento como se terminasse agora. Despertar aberto conta até agora. */
export function runningSleep(timer: SleepTimer, now: number): SleepSpan {
  const endAt = Math.max(now, timer.startAt);
  return {
    startAt: timer.startAt,
    endAt,
    data: {
      wakings: Object.fromEntries(
        Object.entries(timer.data.wakings).map(([id, w]) => [
          id,
          { startAt: w.startAt, endAt: w.endAt ?? Math.max(endAt, w.startAt) },
        ]),
      ),
    },
  };
}

/**
 * Encerra o sono. Se havia um despertar aberto, o bebê não voltou a dormir: o sono terminou
 * quando ele começou. `null` quando não sobra duração.
 */
export function finishSleep(
  timer: SleepTimer,
  now: number,
  timeZone: string,
  night: NightPeriod = DEFAULT_NIGHT,
): (Interval & { data: SleepData }) | null {
  const open = openWaking(timer);
  const endAt = open ? open[1].startAt : now;
  if (endAt <= timer.startAt) return null;
  const wakings: SleepData['wakings'] = {};
  for (const [id, waking] of Object.entries(timer.data.wakings)) {
    if (waking.endAt !== null && waking.endAt > waking.startAt && waking.startAt < endAt)
      wakings[id] = { startAt: waking.startAt, endAt: Math.min(waking.endAt, endAt) };
  }
  const { kind, kindSource } = timer.data;
  const span = { startAt: timer.startAt, endAt };
  return {
    ...span,
    data: {
      kind: kindSource === 'user' ? kind : classifySleep(span, timeZone, night),
      kindSource,
      wakings,
    },
  };
}

/** Provável esquecimento do cronômetro, e não avaliação do sono. */
export const isUnusuallyLong = ({ startAt, endAt }: Interval, kind: SleepKind) =>
  endAt - startAt > (kind === 'night' ? 14 : 5) * HOUR;

export const findOverlap = <T extends Interval & { id: string }>(
  span: Interval,
  others: readonly T[],
  ownId?: string,
) => others.find((other) => other.id !== ownId && overlap(span, other) > 0);
