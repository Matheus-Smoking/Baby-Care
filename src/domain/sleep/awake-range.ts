import { HOUR, MINUTE } from '../time/clock';

const CLEVELAND = {
  name: 'Cleveland Clinic',
  url: 'https://health.clevelandclinic.org/wake-windows-by-age',
};
const NAPPER = {
  name: 'Napper',
  url: 'https://napper.app/en/blog/baby-sleep/wake-windows-by-age/',
};

/** Tempo acordado entre sonos por mês completo de idade. Ver docs/research, seção 7.2. */
const RANGES = [
  { untilMonth: 1, min: 30 * MINUTE, max: HOUR, source: CLEVELAND },
  { untilMonth: 3, min: HOUR, max: 2 * HOUR, source: CLEVELAND },
  { untilMonth: 5, min: 75 * MINUTE, max: 2.5 * HOUR, source: CLEVELAND },
  { untilMonth: 7, min: 2 * HOUR, max: 4 * HOUR, source: CLEVELAND },
  { untilMonth: 10, min: 2.5 * HOUR, max: 4.5 * HOUR, source: CLEVELAND },
  { untilMonth: 15, min: 3 * HOUR, max: 6 * HOUR, source: CLEVELAND },
  { untilMonth: 24, min: 4 * HOUR, max: 6 * HOUR, source: NAPPER },
] as const;

export type AwakeRange = (typeof RANGES)[number];

/** `null` fora das idades cobertas pelas fontes. */
export const awakeRange = (months: number): AwakeRange | null =>
  RANGES.find(({ untilMonth }) => months < untilMonth) ?? null;

/** Meio da faixa, interpolado entre as idades para não saltar na troca de mês (heurística nossa). */
export function typicalAwake(months: number): number | null {
  const range = awakeRange(months);
  if (!range) return null;
  const points = RANGES.map((r, i) => ({
    month: ((RANGES[i - 1]?.untilMonth ?? 0) + r.untilMonth) / 2,
    value: (r.min + r.max) / 2,
  }));
  const after = points.findIndex(({ month }) => month >= months);
  const b = points[after === -1 ? points.length - 1 : after];
  const a = points[(after === -1 ? points.length : after) - 1] ?? b;
  if (!a || !b) return null;
  const share = b.month === a.month ? 1 : Math.min(1, (months - a.month) / (b.month - a.month));
  const value = a.value + share * (b.value - a.value);
  return Math.min(range.max, Math.max(range.min, value));
}
