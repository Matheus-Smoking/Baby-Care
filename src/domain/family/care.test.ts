import { describe, expect, test } from 'vitest';
import { describe as text } from '../events/describe';
import { recordSchema, type BabyEvent } from '../events/event';
import { dayTotals, feedCount, nextFeed } from '../events/summary';
import { compareReports } from '../reports/report';
import { careSettingsSchema, DEFAULT_CARE, MAX_ACTIVITIES, withActivity } from './care';

const TZ = 'America/Sao_Paulo';
const DAY = '2026-06-14';
const at = (clock: string) => Date.parse(`${DAY}T${clock}:00-03:00`);
const base = { note: null, createdBy: 'a', createdAt: 0 };
const pumping = (leftMl: number | null, rightMl: number | null, totalMl: number) => ({
  ...base,
  id: 'p',
  type: 'pumping' as const,
  startAt: at('09:00'),
  endAt: at('09:20'),
  data: { leftMl, rightMl, totalMl },
});
const tummy: BabyEvent = {
  ...base,
  id: 't',
  type: 'tummyTime',
  startAt: at('10:00'),
  endAt: at('10:05'),
  data: {},
};
const potty: BabyEvent = {
  ...base,
  id: 'v',
  type: 'potty',
  startAt: at('11:00'),
  endAt: null,
  data: { pee: true, poop: false },
};

describe('ordenha', () => {
  test.each([
    [60, 50, 110, true],
    [60, 50, 100, false],
    [60, null, 60, true],
    [60, null, 90, true],
    [60, null, 50, false],
    [null, null, 80, true],
    [0, 0, 0, false],
  ])('esquerdo %s, direito %s e total %s: %s', (left, right, total, ok) => {
    expect(recordSchema.safeParse(pumping(left, right, total)).success).toBe(ok);
  });
  test('não conta como alimentação do bebê', () => {
    const events = [pumping(60, 50, 110)];
    const totals = dayTotals(DAY, TZ, events, null, 0);
    expect(totals).toMatchObject({ pumpings: 1, pumpedMl: 110, bottleMl: 0 });
    expect(feedCount(totals)).toBe(0);
    expect(nextFeed(events, at('12:00'))).toEqual({ kind: 'learning', missing: 6 });
    const { current } = compareReports(events, '2026-06-15', 7, TZ);
    expect(current.pumping).toEqual({ days: 1, mlPerDay: 110, timesPerDay: 1 });
    expect(current.bottleMlPerDay).toBeNull();
    expect(current.coverage.feeding).toBe(0);
  });
});

test('bruços e penico têm conta própria: penico não é troca de fralda', () => {
  const totals = dayTotals(DAY, TZ, [tummy, potty], null, 0);
  expect(totals).toMatchObject({ tummyTime: 300_000, potties: 1, changes: 0, pee: 0 });
  expect(text(tummy, TZ)).toEqual({ title: 'Bruços', time: '10:00 às 10:05', detail: '5 min' });
  expect(text(potty, TZ).detail).toBe('xixi');
});

test('atividade da família exige nome, e as fixas não têm', () => {
  const activity = (data: unknown) =>
    recordSchema.safeParse({ ...base, type: 'activity', startAt: at('10:00'), endAt: null, data })
      .success;
  expect(activity({ kind: 'bath', name: null })).toBe(true);
  expect(activity({ kind: 'custom', name: 'Natação' })).toBe(true);
  expect(activity({ kind: 'custom', name: null })).toBe(false);
  expect(activity({ kind: 'bath', name: 'Natação' })).toBe(false);
});

test('inclui atividade sem repetir nem passar do limite', () => {
  expect(withActivity(['Natação'], ' Música ')).toEqual(['Natação', 'Música']);
  expect(withActivity(['Natação'], 'natacao')).toBeNull();
  expect(withActivity([], '  ')).toBeNull();
  const full = Array.from({ length: MAX_ACTIVITIES }, (_, i) => `Atividade ${i}`);
  expect(withActivity(full, 'Mais uma')).toBeNull();
  expect(careSettingsSchema.safeParse(DEFAULT_CARE).success).toBe(true);
  expect(careSettingsSchema.safeParse({ hidden: ['sleep'], activities: [] }).success).toBe(false);
});
