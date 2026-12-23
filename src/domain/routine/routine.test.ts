import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import {
  BED_LIMITS,
  buildRoutine,
  fits,
  MIN_AWAKE,
  moveNap,
  NAP_LIMITS,
  outsideRange,
  routineSchema,
  WAKE_LIMITS,
  windowsOf,
} from './routine';

describe('planejador de rotina', () => {
  test('reparte o dia', () => {
    const routine = buildRoutine(7 * 60, 19 * 60, 2, 60);
    expect(routine?.naps).toEqual([
      { start: 620, minutes: 60 },
      { start: 880, minutes: 60 },
    ]);
    expect(routine && windowsOf(routine)).toEqual([200, 200, 200]);
  });
  test('avisa quando as metas não cabem', () => {
    expect(buildRoutine(10 * 60, 17 * 60, 6, 70)).toBeNull();
    expect(buildRoutine(7 * 60, 19 * 60, 0, 60)?.naps).toEqual([]);
  });
  test('qualquer plano aceito não tem blocos sobrepostos e fica no mesmo dia', () => {
    const plan = fc.tuple(
      fc.integer(WAKE_LIMITS),
      fc.integer(BED_LIMITS),
      fc.integer({ min: 0, max: 6 }),
      fc.integer(NAP_LIMITS),
      fc.integer({ min: 0, max: 5 }),
      fc.integer({ min: 0, max: 1439 }),
      fc.integer(NAP_LIMITS),
    );
    fc.assert(
      fc.property(plan, ([wake, bed, count, minutes, index, start, longer]) => {
        const routine = buildRoutine(wake, bed, count, minutes);
        if (!routine) return;
        const moved = index < count ? moveNap(routine, index, { start, minutes: longer }) : null;
        for (const result of [routine, moved]) {
          if (!result) continue;
          expect(Math.min(...windowsOf(result))).toBeGreaterThanOrEqual(MIN_AWAKE);
          expect(result.bed).toBeLessThan(1440);
          expect(routineSchema.safeParse(result).success).toBe(true);
        }
      }),
    );
  });
  test('aumentar uma soneca empurra as seguintes', () => {
    const routine = {
      wake: 420,
      bed: 1140,
      naps: [
        { start: 600, minutes: 60 },
        { start: 840, minutes: 60 },
      ],
    };
    expect(moveNap(routine, 0, { minutes: 90 })?.naps).toEqual([
      { start: 600, minutes: 90 },
      { start: 870, minutes: 60 },
    ]);
    expect(moveNap(routine, 0, { start: 900 })).toBeNull();
    expect(moveNap(routine, 0, { start: 400 })).toBeNull();
  });
  test('recusa sobreposição vinda do banco e aponta janelas fora da faixa', () => {
    const wrong = {
      wake: 420,
      bed: 1140,
      naps: [
        { start: 600, minutes: 120 },
        { start: 700, minutes: 60 },
      ],
    };
    expect(fits(wrong)).toBe(false);
    expect(routineSchema.safeParse(wrong).success).toBe(false);
    const routine = { wake: 420, bed: 1140, naps: [{ start: 600, minutes: 60 }] };
    expect(outsideRange(routine, { min: 120, max: 240 })).toEqual([480]);
  });
});
