import { addDays, addMonths, daysBetween, type CivilDate } from './civil-date';

export type PeriodKind = 'day' | 'week' | 'month';
export interface Period {
  kind: PeriodKind;
  first: CivilDate;
  last: CivilDate;
}

/** 0 é domingo. */
export const weekday = (date: CivilDate) => ((daysBetween('1970-01-04', date) % 7) + 7) % 7;

/** Período de calendário que contém a data. A semana começa no domingo. */
export function periodOf(kind: PeriodKind, date: CivilDate): Period {
  if (kind === 'day') return { kind, first: date, last: date };
  if (kind === 'week') {
    const first = addDays(date, -weekday(date));
    return { kind, first, last: addDays(first, 6) };
  }
  const first = `${date.slice(0, 7)}-01`;
  return { kind, first, last: addDays(addMonths(first, 1), -1) };
}

/** Data que cai no período vizinho. */
export const shift = ({ kind, first, last }: Period, step: 1 | -1): CivilDate =>
  kind === 'month' ? addMonths(first, step) : step === 1 ? addDays(last, 1) : addDays(first, -1);

export const datesOf = ({ first, last }: Pick<Period, 'first' | 'last'>): CivilDate[] =>
  Array.from({ length: daysBetween(first, last) + 1 }, (_, i) => addDays(first, i));

const format = (date: CivilDate, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('pt-BR', { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
/** "20/06" */
export const shortDate = (date: CivilDate) => `${date.slice(8)}/${date.slice(5, 7)}`;
export const longDate = (date: CivilDate) =>
  format(date, { weekday: 'long', day: 'numeric', month: 'long' });
export const fullDate = (date: CivilDate) => `${shortDate(date)}/${date.slice(0, 4)}`;

export const periodLabel = ({ kind, first, last }: Period) =>
  kind === 'day'
    ? format(first, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : kind === 'week'
      ? `${shortDate(first)} a ${fullDate(last)}`
      : format(first, { month: 'long', year: 'numeric' });
