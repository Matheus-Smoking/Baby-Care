import type { BabyEvent, EventType } from '../events/event';
import { isType } from '../events/event';
import { dayTotals, feedCount } from '../events/summary';
import { formatNumber } from '../events/describe';
import { addDays, civilDateAt, daysBetween, type CivilDate } from '../time/civil-date';
import { formatDuration, HOUR, MINUTE, minuteOfDay } from '../time/clock';
import { datesOf } from '../time/period';
import { asleepTime } from '../sleep/sleep';
import { clockOf } from '../sleep/settings';

/** Compara os últimos 7 dias completos com os 7 anteriores. */
export const INSIGHT_DAYS = 14;
const HALF = INSIGHT_DAYS / 2;
/** Descoberta dispensada volta a aparecer depois disso, se ainda valer. */
export const DISMISS_DAYS = 14;

export type InsightId =
  'nap-length' | 'nap-count' | 'night-length' | 'bedtime' | 'wakings' | 'feeds';

/** Um dia usado na conta, para a pessoa conferir os registros dele. */
export interface Evidence {
  date: CivilDate;
  value: string;
}
export interface Insight {
  id: InsightId;
  title: string;
  text: string;
  /** Registros que entraram: o filtro do histórico. */
  types: readonly EventType[];
  recent: Evidence[];
  previous: Evidence[];
}

interface Sample {
  date: CivilDate;
  value: number;
}
interface Rule {
  id: InsightId;
  types: readonly EventType[];
  /** Dias com registro exigidos em cada metade. */
  minDays: number;
  /** Mudança mínima para valer a pena mostrar: absoluta e em proporção. */
  minChange: number;
  minShare: number;
  middle: 'median' | 'mean';
  format: (value: number) => string;
  title: (up: boolean) => string;
  text: (before: string, now: string) => string;
}

/** Limiares são escolhas nossas, para não apontar variação comum do dia a dia. */
const RULES: Rule[] = [
  {
    id: 'nap-length',
    types: ['sleep'],
    minDays: 4,
    minChange: 10 * MINUTE,
    minShare: 0.2,
    middle: 'median',
    format: formatDuration,
    title: (up) => (up ? 'Sonecas mais longas' : 'Sonecas mais curtas'),
    text: (before, now) => `A duração típica da soneca passou de ${before} para ${now}.`,
  },
  {
    id: 'nap-count',
    types: ['sleep'],
    minDays: 5,
    minChange: 0.7,
    minShare: 0,
    middle: 'mean',
    format: (value) => formatNumber(value, 1),
    title: (up) => (up ? 'Mais sonecas por dia' : 'Menos sonecas por dia'),
    text: (before, now) =>
      `A média passou de ${before} para ${now} por dia. Pode ser uma fase de mudança ou só falta de registro.`,
  },
  {
    id: 'night-length',
    types: ['sleep'],
    minDays: 4,
    minChange: 45 * MINUTE,
    minShare: 0,
    middle: 'median',
    format: formatDuration,
    title: (up) => (up ? 'Noites com mais sono' : 'Noites com menos sono'),
    text: (before, now) => `O sono típico da noite passou de ${before} para ${now}.`,
  },
  {
    id: 'bedtime',
    types: ['sleep'],
    minDays: 4,
    minChange: 30,
    minShare: 0,
    middle: 'median',
    format: (value) => clockOf(((Math.round(value) % 1440) + 1440) % 1440),
    title: (up) => (up ? 'Dormindo mais tarde' : 'Dormindo mais cedo'),
    text: (before, now) => `O horário típico de dormir à noite passou de ${before} para ${now}.`,
  },
  {
    id: 'wakings',
    types: ['sleep'],
    minDays: 4,
    minChange: 1,
    minShare: 0,
    middle: 'mean',
    format: (value) => formatNumber(value, 1),
    title: (up) => (up ? 'Mais despertares à noite' : 'Menos despertares à noite'),
    text: (before, now) => `A média registrada passou de ${before} para ${now} por noite.`,
  },
  {
    id: 'feeds',
    types: ['nursing', 'bottle', 'solids'],
    minDays: 5,
    minChange: 1,
    minShare: 0.2,
    middle: 'mean',
    format: (value) => formatNumber(value, 1),
    title: (up) => (up ? 'Mais alimentações por dia' : 'Menos alimentações por dia'),
    text: (before, now) => `A média passou de ${before} para ${now} por dia.`,
  },
];

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
function median(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length / 2;
  return ((sorted[Math.ceil(half) - 1] ?? 0) + (sorted[Math.floor(half)] ?? 0)) / 2;
}

/** Um valor por dia com registro. Dia sem registro fica de fora: não é zero. */
function samplesOf(
  events: readonly BabyEvent[],
  dates: readonly CivilDate[],
  timeZone: string,
): Record<InsightId, Sample[]> {
  const sleeps = events.filter(isType('sleep'));
  const result: Record<InsightId, Sample[]> = {
    'nap-length': [],
    'nap-count': [],
    'night-length': [],
    bedtime: [],
    wakings: [],
    feeds: [],
  };
  for (const date of dates) {
    const naps = sleeps.filter(
      (s) => s.data.kind === 'nap' && civilDateAt(s.startAt, timeZone) === date,
    );
    // Dormir às 00:30 ainda é a noite de ontem.
    const night = sleeps
      .filter(
        (s) => s.data.kind === 'night' && civilDateAt(s.startAt - 12 * HOUR, timeZone) === date,
      )
      .sort((a, b) => a.startAt - b.startAt);
    const first = night[0];
    if (naps.length > 0)
      result['nap-length'].push({ date, value: median(naps.map((nap) => asleepTime(nap))) });
    if (naps.length > 0 || first) result['nap-count'].push({ date, value: naps.length });
    if (first) {
      const minute = minuteOfDay(first.startAt, timeZone);
      result.bedtime.push({ date, value: minute < 720 ? minute + 1440 : minute });
      result['night-length'].push({
        date,
        value: night.reduce((sum, part) => sum + asleepTime(part), 0),
      });
      result.wakings.push({
        date,
        value: night.reduce((sum, p) => sum + Object.keys(p.data.wakings).length, night.length - 1),
      });
    }
    const feeds = feedCount(dayTotals(date, timeZone, events, null, 0));
    if (feeds > 0) result.feeds.push({ date, value: feeds });
  }
  return result;
}

export function findInsights(
  events: readonly BabyEvent[],
  today: CivilDate,
  timeZone: string,
): Insight[] {
  const dates = datesOf({ first: addDays(today, -INSIGHT_DAYS), last: addDays(today, -1) });
  const samples = samplesOf(events, dates, timeZone);
  const middleDate = addDays(today, -HALF);
  return RULES.flatMap((rule) => {
    const all = samples[rule.id];
    const previous = all.filter(({ date }) => date < middleDate);
    const recent = all.filter(({ date }) => date >= middleDate);
    if (previous.length < rule.minDays || recent.length < rule.minDays) return [];
    const middle = rule.middle === 'mean' ? mean : median;
    const before = middle(previous.map(({ value }) => value));
    const now = middle(recent.map(({ value }) => value));
    const change = Math.abs(now - before);
    if (change < rule.minChange || change < rule.minShare * before) return [];
    const shown = (list: Sample[]) =>
      list.map(({ date, value }) => ({ date, value: rule.format(value) }));
    return [
      {
        id: rule.id,
        types: rule.types,
        title: rule.title(now > before),
        text: rule.text(rule.format(before), rule.format(now)),
        recent: shown(recent),
        previous: shown(previous),
      },
    ];
  });
}

/** Data em que cada descoberta foi dispensada. */
export type Dismissed = Partial<Record<InsightId, CivilDate>>;
export const visibleInsights = (
  insights: readonly Insight[],
  dismissed: Dismissed,
  today: CivilDate,
) =>
  insights.filter(({ id }) => {
    const on = dismissed[id];
    return !on || daysBetween(on, today) >= DISMISS_DAYS;
  });
