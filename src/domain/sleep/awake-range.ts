import { HOUR, MINUTE } from '../time/clock';

export const AWAKE_RANGE_SOURCE = {
  name: 'Cleveland Clinic',
  url: 'https://health.clevelandclinic.org/wake-windows-by-age',
};

/** Tempo acordado entre sonos por mês completo de idade. Ver docs/research, seção 7.2. */
const RANGES = [
  { untilMonth: 1, min: 30 * MINUTE, max: HOUR },
  { untilMonth: 3, min: HOUR, max: 2 * HOUR },
  { untilMonth: 5, min: 75 * MINUTE, max: 2.5 * HOUR },
  { untilMonth: 7, min: 2 * HOUR, max: 4 * HOUR },
  { untilMonth: 10, min: 2.5 * HOUR, max: 4.5 * HOUR },
  { untilMonth: 15, min: 3 * HOUR, max: 6 * HOUR },
] as const;

/** `null` fora das idades cobertas pela fonte. */
export const awakeRange = (months: number) =>
  RANGES.find(({ untilMonth }) => months < untilMonth) ?? null;
