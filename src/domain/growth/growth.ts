import type { BabyEvent, MeasurementData } from '../events/event';
import { ageOn, correctedAgeOn } from '../family/age';
import type { Child } from '../family/child';
import { civilDateAt, daysBetween, type CivilDate } from '../time/civil-date';
import type { Lms } from './who-lms';

export const GROWTH_SOURCE = {
  name: 'OMS, 2006, publicada pelo CDC',
  url: 'https://www.cdc.gov/growthcharts/who-data-files.htm',
};

export type Measure = 'weight' | 'length' | 'head';
/** Tabela de um sexo, carregada só na tela de crescimento. */
export type GrowthTable = Record<Measure, readonly Lms[]>;

export const FIELDS = {
  weight: { field: 'weightG', divisor: 1000 },
  length: { field: 'heightMm', divisor: 10 },
  head: { field: 'headMm', divisor: 10 },
} as const satisfies Record<Measure, { field: keyof MeasurementData; divisor: number }>;

const MONTH = 30.4375;
/** Última idade coberta pela tabela. */
export const TABLE_MONTHS = 24;

/** z = ((X/M)^L − 1) / (L·S); com L = 0, ln(X/M)/S. */
export const zScore = (value: number, [l, m, s]: Lms) =>
  l === 0 ? Math.log(value / m) / s : ((value / m) ** l - 1) / (l * s);
export const valueAt = (z: number, [l, m, s]: Lms) =>
  l === 0 ? m * Math.exp(s * z) : m * (1 + l * s * z) ** (1 / l);

/** Distribuição normal acumulada, de 0 a 100. Abramowitz e Stegun, 26.2.17: erro abaixo de 1e-7. */
export function percentile(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly =
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const tail = (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * poly;
  return 100 * (z >= 0 ? 1 - tail : tail);
}

/** Entre dois meses, interpola os três parâmetros. `null` fora da tabela. */
export function lmsAt(rows: readonly Lms[], months: number): Lms | null {
  if (months < 0 || months > TABLE_MONTHS) return null;
  const a = rows[Math.floor(months)];
  const b = rows[Math.ceil(months)];
  if (!a || !b) return null;
  const share = months - Math.floor(months);
  const mix = (i: 0 | 1 | 2) => a[i] + share * (b[i] - a[i]);
  return [mix(0), mix(1), mix(2)];
}

/**
 * Idade em meses para a curva: corrigida em prematuros até 24 meses, como orienta a Caderneta
 * da Criança. `null` antes da data prevista do parto, que a tabela da OMS não cobre.
 */
export function growthAge(
  child: Pick<Child, 'birthDate' | 'dueDate'>,
  date: CivilDate,
): number | null {
  if (daysBetween(child.birthDate, date) < 0) return null;
  const corrected = correctedAgeOn(child, date);
  if (corrected.kind === 'before-due-date') return null;
  const age = corrected.kind === 'corrected' ? corrected.age : ageOn(child.birthDate, date);
  return age.totalDays / MONTH;
}

export interface GrowthPoint {
  id: string;
  date: CivilDate;
  /** Em kg ou cm. */
  value: number;
  months: number | null;
  percentile: number | null;
}

export function growthSeries(
  measure: Measure,
  events: readonly BabyEvent<'measurement'>[],
  child: Pick<Child, 'birthDate' | 'dueDate'>,
  table: GrowthTable | null,
  timeZone: string,
): GrowthPoint[] {
  const { field, divisor } = FIELDS[measure];
  return [...events]
    .sort((a, b) => a.startAt - b.startAt)
    .flatMap((event) => {
      const raw = event.data[field];
      if (raw === null) return [];
      const value = raw / divisor;
      const date = civilDateAt(event.startAt, timeZone);
      const months = growthAge(child, date);
      const lms = table && months !== null ? lmsAt(table[measure], months) : null;
      return [
        { id: event.id, date, value, months, percentile: lms && percentile(zScore(value, lms)) },
      ];
    });
}

/** "abaixo de 1", "42", "acima de 99": uma casa a mais seria precisão falsa. */
export const formatPercentile = (value: number) =>
  value < 1 ? 'abaixo de 1' : value > 99 ? 'acima de 99' : String(Math.round(value));

/** Mudança improvável em relação à medida anterior: provável erro de digitação, e não avaliação. */
export function isUnlikely(
  data: MeasurementData,
  at: number,
  others: readonly BabyEvent<'measurement'>[],
): boolean {
  const previous = (field: keyof MeasurementData) =>
    others
      .filter((e) => e.startAt < at && e.data[field] !== null)
      .sort((a, b) => b.startAt - a.startAt)[0]?.data[field] ?? null;
  const weight = previous('weightG');
  const height = previous('heightMm');
  const head = previous('headMm');
  return (
    (data.weightG !== null &&
      weight !== null &&
      (data.weightG < weight * 0.85 || data.weightG > weight * 1.5)) ||
    (data.heightMm !== null &&
      height !== null &&
      (data.heightMm < height - 20 || data.heightMm > height * 1.25)) ||
    (data.headMm !== null && head !== null && (data.headMm < head - 10 || data.headMm > head * 1.2))
  );
}
