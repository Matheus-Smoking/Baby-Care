import type { SleepTimer } from '../events/event';
import { ageOn, correctedAgeOn } from '../family/age';
import { addDays, civilDateAt, daysBetween, type CivilDate } from '../time/civil-date';
import { DAY, fromLocal, HOUR, MINUTE, type Interval } from '../time/clock';
import { awakeRange, typicalAwake, type AwakeRange } from './awake-range';
import {
  awakeWindows,
  dayPatterns,
  recentQuantile,
  type AwakeWindow,
  type Block,
  type DayPattern,
  type Position,
  type Sample,
} from './history';
import { AUTOMATIC, clockOf, NAPS_LIMIT, nightOf, type SleepSettings } from './settings';
import { suggestKind } from './sleep';

// Heurísticas nossas, a calibrar. Não são valores clínicos. Ver docs/architecture, seção 6.
export const HISTORY_DAYS = 14;
const YOUNG_DAYS = 56;
/** Quantas janelas equivalem à referência da idade na combinação. */
const PRIOR = 5;
const GAP_FACTOR = 1.5;
const CLAMP = 0.15;
const SHORT_NAP = 45 * MINUTE;
const SHORT_NAP_CUT = 0.1;
const DEFAULT_NAP = HOUR;
const DEFAULT_BEDTIME = 19 * 60 + 30;
const MIN_HALF = 15 * MINUTE;
const MIN_DAYS = 3;
/** Diferença da hora de dormir que vale fugir em uma soneca do número habitual. */
const NAP_CHANGE_COST = 30 * MINUTE;
const PLAUSIBLE_BEDTIME = 90 * MINUTE;
const MIN_COMPARISONS = 10;

/** Ponto de partida: idade ou valores da família. */
export interface Base {
  min: number;
  max: number;
  center: number;
  source: AwakeRange['source'] | null;
  /** Nesta idade o sono ainda é irregular: só a faixa. */
  young: boolean;
}

export function baseFor(
  child: { birthDate: CivilDate; dueDate: CivilDate | null },
  settings: SleepSettings,
  today: CivilDate,
): Base | null {
  if (daysBetween(child.birthDate, today) < 0) return null;
  const corrected = correctedAgeOn(child, today);
  const age =
    corrected.kind === 'corrected'
      ? corrected.age
      : corrected.kind === 'before-due-date'
        ? null
        : ageOn(child.birthDate, today);
  const young = age === null || age.totalDays < YOUNG_DAYS;
  if (settings.awake) {
    const min = settings.awake.min * MINUTE;
    const max = settings.awake.max * MINUTE;
    return { min, max, center: (min + max) / 2, source: null, young };
  }
  if (!age) return null;
  const months = age.months + age.days / 31;
  const range = awakeRange(months);
  const center = typicalAwake(months);
  return range && center !== null
    ? { min: range.min, max: range.max, center, source: range.source, young }
    : null;
}

export type Method = 'personal' | 'age' | 'manual';
export type Confidence = 'low' | 'medium' | 'high';

/** O que já se sabia em um instante. Nada depois de `at` entra. */
interface Known {
  at: number;
  windows: AwakeWindow[];
  naps: Sample[];
  bedtimes: Sample[];
  days: DayPattern[];
}

export interface History {
  blocks: readonly Block[];
  windows: AwakeWindow[];
  days: DayPattern[];
}

export const historyOf = (blocks: readonly Block[], base: Base): History => {
  const limit = base.max * GAP_FACTOR;
  return { blocks, windows: awakeWindows(blocks, limit), days: dayPatterns(blocks, limit) };
};

/** Depois da meia-noite continua a contagem da noite anterior: 00:30 vira 24:30. */
const eveningMinute = (minute: number) => (minute < 12 * 60 ? minute + 24 * 60 : minute);

function knownAt({ blocks, windows, days }: History, at: number): Known {
  const recent = (time: number) => time <= at && time > at - HISTORY_DAYS * DAY;
  const past = blocks.filter(({ endAt }) => recent(endAt));
  return {
    at,
    windows: windows.filter(({ to }) => recent(to.endAt)),
    naps: past
      .filter(({ kind }) => kind === 'nap')
      .map(({ startAt, endAt }) => ({ value: endAt - startAt, at: endAt })),
    bedtimes: past
      .filter(
        ({ kind, startMinute }) => kind === 'night' && (startMinute >= 960 || startMinute < 180),
      )
      .map(({ startMinute, endAt }) => ({ value: eveningMinute(startMinute), at: endAt })),
    days: days.filter((day) => recent(day.knownAt)),
  };
}

export interface WindowEstimate {
  center: number;
  half: number;
  /** Janelas da criança usadas, e quanto pesaram (0 a 1). */
  sample: number;
  weight: number;
  personal: number | null;
}

const mix = (a: number, b: number, share: number) => a + share * (b - a);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function estimateWindow(
  position: Position,
  known: Known,
  base: Base,
  { adjust }: SleepSettings,
  method: Method,
): WindowEstimate {
  const ageHalf = (base.max - base.min) / 2;
  const shift = adjust * MINUTE;
  if (method !== 'personal')
    return {
      center: base.center + (method === 'age' ? shift : 0),
      half: Math.max(MIN_HALF, ageHalf),
      sample: 0,
      weight: 0,
      personal: null,
    };
  const samples = known.windows.map((w) => ({ value: w.length, at: w.to.endAt, w }));
  const same = samples.filter(({ w }) => w.position === position);
  const overall = recentQuantile(samples, known.at);
  const specific = recentQuantile(same, known.at);
  const weight = samples.length / (samples.length + PRIOR);
  const general = overall === null ? base.center : mix(base.center, overall, weight);
  const center =
    specific === null ? general : mix(general, specific, same.length / (same.length + PRIOR));
  const spread = recentQuantile(
    samples.map(({ value, at, w }) => {
      const own = w.position === position ? (specific ?? general) : general;
      return { value: Math.abs(value - own), at };
    }),
    known.at,
    0.8,
  );
  return {
    center: clamp(center + shift, base.min * (1 - CLAMP), base.max * (1 + CLAMP)),
    half: Math.max(MIN_HALF, spread === null ? ageHalf : mix(ageHalf, spread, weight)),
    sample: samples.length,
    weight,
    personal: specific ?? overall,
  };
}

export interface PlannedSleep extends Interval {
  kind: 'nap' | 'night';
}
export interface Scenario {
  /** Sonecas do dia inteiro neste cenário, contando as que já aconteceram. */
  naps: number;
  bedtime: number;
  sleeps: PlannedSleep[];
}

interface Plan {
  chosen: Scenario;
  alternatives: Scenario[];
  window: WindowEstimate;
  /** Quanto a soneca curta encurtou a janela, de 0 a 0,1. */
  shortNapCut: number;
}

function wallClock(date: CivilDate, minute: number, timeZone: string) {
  const day = minute >= 1440 ? addDays(date, 1) : date;
  return fromLocal(`${day}T${clockOf(Math.round(minute) % 1440)}`, timeZone) ?? 0;
}

/** Sonecas desde que a última noite terminou. */
function napsSinceNight(blocks: readonly Block[], at: number) {
  let naps = 0;
  for (const block of [...blocks].reverse()) {
    if (block.endAt > at) continue;
    if (block.kind === 'night' || at - block.endAt > 18 * HOUR) break;
    naps += 1;
  }
  return naps;
}

/** Simula o resto do dia para cada número de sonecas e escolhe o que melhor chega à noite. */
function planDay(
  history: History,
  known: Known,
  last: Block,
  base: Base,
  settings: SleepSettings,
  timeZone: string,
  method: Method,
): Plan {
  const estimates = {
    first: estimateWindow('first', known, base, settings, method),
    middle: estimateWindow('middle', known, base, settings, method),
    last: estimateWindow('last', known, base, settings, method),
  };
  const wokeAt = last.endAt;
  const length = wokeAt - last.startAt;
  const shortNapCut =
    method === 'personal' && last.kind === 'nap' && length < SHORT_NAP
      ? SHORT_NAP_CUT * (1 - length / SHORT_NAP)
      : 0;
  const napLength = mix(
    DEFAULT_NAP,
    recentQuantile(known.naps, known.at) ?? DEFAULT_NAP,
    known.naps.length / (known.naps.length + PRIOR),
  );
  const done = napsSinceNight([...history.blocks.filter((b) => b.endAt < wokeAt), last], wokeAt);
  const usualNaps =
    known.days.length >= MIN_DAYS
      ? recentQuantile(
          known.days.map(({ naps, knownAt: at }) => ({ value: naps, at })),
          known.at,
        )
      : null;
  const learned =
    known.bedtimes.length >= MIN_DAYS ? recentQuantile(known.bedtimes, known.at) : null;
  const target = wallClock(
    civilDateAt(wokeAt, timeZone),
    settings.night?.start ?? learned ?? DEFAULT_BEDTIME,
    timeZone,
  );

  const positionOf = (index: number, remaining: number): Position =>
    index === remaining ? 'last' : index === 0 && last.kind === 'night' ? 'first' : 'middle';
  const simulate = (remaining: number): Scenario => {
    const sleeps: PlannedSleep[] = [];
    let at = wokeAt;
    for (let i = 0; i <= remaining; i += 1) {
      const { center } = estimates[positionOf(i, remaining)];
      at += center * (i === 0 ? 1 - shortNapCut : 1);
      const kind = i === remaining ? 'night' : 'nap';
      const endAt = kind === 'nap' ? at + napLength : at;
      sleeps.push({ kind, startAt: at, endAt });
      at = endAt;
    }
    return { naps: done + remaining, bedtime: sleeps.at(-1)?.startAt ?? at, sleeps };
  };
  const cost = ({ naps, bedtime }: Scenario) =>
    Math.abs(bedtime - target) +
    (usualNaps === null ? 0 : Math.abs(naps - usualNaps) * NAP_CHANGE_COST);

  const options =
    settings.naps === null
      ? Array.from({ length: Math.max(1, NAPS_LIMIT + 3 - done) }, (_, i) => simulate(i))
      : [simulate(Math.max(0, settings.naps - done))];
  const ranked = options.sort((a, b) => cost(a) - cost(b));
  const chosen = ranked[0] ?? simulate(0);
  return {
    chosen,
    alternatives: ranked
      .slice(1, 2)
      .filter(({ bedtime }) => Math.abs(bedtime - target) <= PLAUSIBLE_BEDTIME),
    window: estimates[positionOf(0, chosen.sleeps.length - 1)],
    shortNapCut,
  };
}

/** Acordou no meio da noite: o próximo sono é a continuação dela. */
const stillNight = (last: Block, settings: SleepSettings, timeZone: string) =>
  last.kind === 'night' && suggestKind(last.endAt, timeZone, nightOf(settings)) === 'night';

// ---- Previsto x real

export interface Comparison {
  wokeAt: number;
  low: number;
  high: number;
  estimated: number;
  actual: number;
  /** Erro absoluto da referência da idade, no mesmo sono. */
  ageError: number;
}
export interface Evaluation {
  comparisons: Comparison[];
  /** Erro absoluto médio, em milissegundos. */
  error: number | null;
  ageError: number | null;
  /** Quantas vezes o sono começou dentro da faixa, de 0 a 1. */
  coverage: number | null;
  method: Method;
}

const average = (values: number[]) =>
  values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;

/** Refaz cada estimativa só com o que se sabia ao acordar, e compara com o que aconteceu. */
export function evaluate(
  history: History,
  base: Base,
  settings: SleepSettings,
  timeZone: string,
): Evaluation {
  if (settings.awake || base.young)
    return {
      comparisons: [],
      error: null,
      ageError: null,
      coverage: null,
      method: settings.awake ? 'manual' : 'age',
    };
  const comparisons: Comparison[] = [];
  // O ajuste manual é escolha da família: a comparação mede o cálculo sem ele.
  const plain = { ...settings, adjust: 0 };
  for (const { from, to } of history.windows) {
    const known = knownAt(history, from.endAt);
    if (known.windows.length < PRIOR || stillNight(from, settings, timeZone)) continue;
    const plan = planDay(history, known, from, base, plain, timeZone, 'personal');
    const estimated = plan.chosen.sleeps[0]?.startAt ?? from.endAt;
    comparisons.push({
      wokeAt: from.endAt,
      low: estimated - plan.window.half,
      high: estimated + plan.window.half,
      estimated,
      actual: to.startAt,
      ageError: Math.abs(from.endAt + base.center - to.startAt),
    });
  }
  const error = average(comparisons.map((c) => Math.abs(c.estimated - c.actual)));
  const ageError = average(comparisons.map((c) => c.ageError));
  return {
    comparisons,
    error,
    ageError,
    coverage: average(comparisons.map((c) => (c.actual >= c.low && c.actual <= c.high ? 1 : 0))),
    method:
      comparisons.length >= MIN_COMPARISONS && (error ?? 0) >= (ageError ?? Infinity)
        ? 'age'
        : 'personal',
  };
}

// ---- Previsão

export type Forecast =
  /** Sem referência para a idade nem valores da família. */
  | { kind: 'no-reference' }
  | { kind: 'no-sleep' }
  /** Faz tempo demais desde o último registro: estimar enganaria. */
  | { kind: 'stale' }
  | { kind: 'night' }
  | { kind: 'range'; wokeAt: number; low: number; high: number; late: boolean }
  /** Soneca em andamento: quanto deve aguentar depois de acordar. */
  | { kind: 'asleep'; awakeLow: number; awakeHigh: number }
  | {
      kind: 'estimate';
      next: 'nap' | 'night';
      wokeAt: number;
      at: number;
      low: number;
      high: number;
      /** Passou da faixa: vale observar os sinais, e não o relógio. */
      late: boolean;
      confidence: Confidence;
      method: Method;
      window: WindowEstimate;
      shortNapCut: number;
      plan: Scenario;
      alternatives: Scenario[];
    };

const FIVE = 5 * MINUTE;
const rounded = (at: number) => Math.round(at / FIVE) * FIVE;
/** Minuto exato sugeriria uma precisão que a estimativa não tem. */
const roundedPlan = ({ naps, bedtime, sleeps }: Scenario): Scenario => ({
  naps,
  bedtime: rounded(bedtime),
  sleeps: sleeps.map((s) => ({ ...s, startAt: rounded(s.startAt), endAt: rounded(s.endAt) })),
});

function confidenceOf({ sample, half, center }: WindowEstimate, method: Method): Confidence {
  if (method !== 'personal' || sample < PRIOR) return 'low';
  const width = half / center;
  if (sample >= 15 && width <= 0.2) return 'high';
  return width <= 0.35 ? 'medium' : 'low';
}

export interface ForecastInput {
  history: History;
  timer: SleepTimer | null;
  base: Base | null;
  settings: SleepSettings | null;
  method: Method;
  timeZone: string;
  now: number;
}

export function forecast(input: ForecastInput): Forecast {
  const { history, timer, base, method, timeZone, now } = input;
  const settings = input.settings ?? AUTOMATIC;
  if (!base) return { kind: 'no-reference' };
  if (timer) {
    if (timer.data.kind === 'night') return { kind: 'night' };
    if (base.young) return { kind: 'asleep', awakeLow: base.min, awakeHigh: base.max };
    const known = knownAt(history, now);
    const nap: Block = {
      kind: 'nap',
      startAt: timer.startAt,
      // Ainda não se sabe quanto vai durar: a janela não é encurtada por soneca curta.
      endAt: Math.max(now, timer.startAt + SHORT_NAP),
      startMinute: 0,
    };
    const { window } = planDay(history, known, nap, base, settings, timeZone, method);
    return {
      kind: 'asleep',
      awakeLow: rounded(window.center - window.half),
      awakeHigh: rounded(window.center + window.half),
    };
  }
  const last = history.blocks.reduce<Block | null>(
    (latest, block) => (!latest || block.endAt > latest.endAt ? block : latest),
    null,
  );
  if (!last) return { kind: 'no-sleep' };
  const wokeAt = last.endAt;
  if (now - wokeAt > base.max * GAP_FACTOR) return { kind: 'stale' };
  if (stillNight(last, settings, timeZone)) return { kind: 'night' };
  if (base.young) {
    const high = wokeAt + base.max;
    return { kind: 'range', wokeAt, low: wokeAt + base.min, high, late: now > high };
  }
  const known = knownAt(history, wokeAt);
  const plan = planDay(history, known, last, base, settings, timeZone, method);
  const { chosen, alternatives, window, shortNapCut } = plan;
  const first = chosen.sleeps[0];
  if (!first) return { kind: 'no-sleep' };
  const at = first.startAt;
  const high = rounded(at + window.half);
  return {
    kind: 'estimate',
    next: first.kind,
    wokeAt,
    at: rounded(at),
    low: rounded(Math.max(wokeAt, at - window.half)),
    high,
    late: now > high,
    confidence: confidenceOf(window, method),
    method,
    window,
    shortNapCut,
    plan: roundedPlan(chosen),
    alternatives: alternatives.map(roundedPlan),
  };
}
