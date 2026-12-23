import { z } from 'zod';
import { NAPS_LIMIT } from '../sleep/settings';

/** Minutos do relógio. O dia planejado cabe entre 04:00 e 23:59: nunca cruza a meia-noite. */
export const WAKE_LIMITS = { min: 4 * 60, max: 10 * 60 };
export const BED_LIMITS = { min: 17 * 60, max: 23 * 60 + 45 };
export const NAP_LIMITS = { min: 10, max: 240 };
/** Menor intervalo acordado entre dois sonos do plano. */
export const MIN_AWAKE = 15;

const minute = (min: number, max: number) => z.number().int().min(min).max(max);
const napSchema = z.object({
  start: minute(WAKE_LIMITS.min, BED_LIMITS.max),
  minutes: minute(NAP_LIMITS.min, NAP_LIMITS.max),
});
export type PlannedNap = z.infer<typeof napSchema>;
const shapeSchema = z.object({
  wake: minute(WAKE_LIMITS.min, WAKE_LIMITS.max),
  bed: minute(BED_LIMITS.min, BED_LIMITS.max),
  naps: z.array(napSchema).max(NAPS_LIMIT),
});
export type Routine = z.infer<typeof shapeSchema>;

/** Tempo acordado antes de cada soneca e, por último, antes da noite. */
export function windowsOf({ wake, bed, naps }: Routine): number[] {
  const ends = [wake, ...naps.map(({ start, minutes }) => start + minutes)];
  return [...naps.map(({ start }) => start), bed].map((start, i) => start - (ends[i] ?? 0));
}
export const fits = (routine: Routine) => windowsOf(routine).every((awake) => awake >= MIN_AWAKE);

export const routineSchema = shapeSchema.refine(fits);

const step = 5;
const round = (value: number) => Math.round(value / step) * step;

/** Reparte o tempo acordado por igual. `null` se as metas não cabem no dia. */
export function buildRoutine(
  wake: number,
  bed: number,
  count: number,
  minutes: number,
): Routine | null {
  const awake = (bed - wake - count * minutes) / (count + 1);
  if (awake < MIN_AWAKE) return null;
  const naps = Array.from({ length: count }, (_, i) => ({
    start: round(wake + awake * (i + 1) + minutes * i),
    minutes,
  }));
  const routine = { wake, bed, naps };
  return fits(routine) ? routine : null;
}

/** Muda uma soneca e empurra as seguintes, que mantêm o tempo acordado. `null` se não couber. */
export function moveNap(routine: Routine, index: number, change: Partial<PlannedNap>) {
  const windows = windowsOf(routine);
  const naps = routine.naps.map((nap, i) => (i === index ? { ...nap, ...change } : { ...nap }));
  for (let i = index + 1; i < naps.length; i += 1) {
    const before = naps[i - 1];
    const nap = naps[i];
    if (before && nap) nap.start = before.start + before.minutes + (windows[i] ?? MIN_AWAKE);
  }
  const next = { ...routine, naps };
  return fits(next) ? next : null;
}

/** Janelas do plano fora da faixa usada na idade, em minutos. */
export const outsideRange = (routine: Routine, range: { min: number; max: number }) =>
  windowsOf(routine).filter((awake) => awake < range.min || awake > range.max);
