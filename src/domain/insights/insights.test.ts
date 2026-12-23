import { describe, expect, test } from 'vitest';
import type { BabyEvent } from '../events/event';
import { addDays } from '../time/civil-date';
import { fromLocal, MINUTE } from '../time/clock';
import { findInsights, visibleInsights, type InsightId } from './insights';

const TZ = 'America/Sao_Paulo';
const TODAY = '2026-06-15';
let next = 0;
const at = (daysAgo: number, clock: string) => {
  const value = fromLocal(`${addDays(TODAY, -daysAgo)}T${clock}`, TZ);
  if (value === null) throw new Error(clock);
  return value;
};
const base = (startAt: number) => ({
  id: `e${(next += 1)}`,
  startAt,
  note: null,
  createdBy: 'a',
  createdAt: startAt,
});
const sleep = (
  daysAgo: number,
  clock: string,
  minutes: number,
  kind: 'nap' | 'night' = 'nap',
  wakings = 0,
): BabyEvent => {
  const startAt = at(daysAgo, clock);
  return {
    ...base(startAt),
    type: 'sleep',
    endAt: startAt + minutes * MINUTE,
    data: {
      kind,
      kindSource: 'auto',
      wakings: Object.fromEntries(
        Array.from({ length: wakings }, (_, i) => [
          `w${i}`,
          { startAt: startAt + (i * 30 + 60) * MINUTE, endAt: startAt + (i * 30 + 65) * MINUTE },
        ]),
      ),
    },
  };
};
const bottle = (daysAgo: number, clock: string): BabyEvent => ({
  ...base(at(daysAgo, clock)),
  type: 'bottle',
  endAt: null,
  data: { amountMl: 90, milk: 'formula' },
});
/** Dias 1 a 7 são os recentes; 8 a 14, os anteriores. */
const days = (from: number, to: number, make: (day: number) => BabyEvent[]) =>
  Array.from({ length: to - from + 1 }, (_, i) => make(from + i)).flat();
const ids = (events: BabyEvent[]) => findInsights(events, TODAY, TZ).map(({ id }) => id);

const cases: Record<
  InsightId,
  [now: (day: number) => BabyEvent[], before: (day: number) => BabyEvent[]]
> = {
  'nap-length': [(d) => [sleep(d, '10:00', 40)], (d) => [sleep(d, '10:00', 80)]],
  'nap-count': [
    (d) => [sleep(d, '10:00', 60)],
    (d) => [sleep(d, '10:00', 60), sleep(d, '14:00', 60)],
  ],
  'night-length': [
    (d) => [sleep(d, '20:00', 600, 'night')],
    (d) => [sleep(d, '20:00', 480, 'night')],
  ],
  bedtime: [(d) => [sleep(d, '21:00', 540, 'night')], (d) => [sleep(d, '20:00', 540, 'night')]],
  wakings: [
    (d) => [sleep(d, '20:00', 600, 'night', 1)],
    (d) => [sleep(d, '20:00', 600, 'night', 3)],
  ],
  feeds: [
    (d) => ['08:00', '12:00', '16:00'].map((clock) => bottle(d, clock)),
    (d) => ['08:00', '10:00', '12:00', '14:00', '16:00'].map((clock) => bottle(d, clock)),
  ],
};

describe('descobertas', () => {
  test.each(Object.entries(cases))(
    '%s: aparece, some sem mudança e exige dias',
    (id, [now, before]) => {
      const older = days(8, 14, before);
      expect(ids([...days(1, 7, now), ...older])).toContain(id);
      expect(ids([...days(1, 7, before), ...older])).toEqual([]);
      expect(ids([...days(1, 3, now), ...older])).not.toContain(id);
      expect(ids([...days(1, 7, now), ...days(8, 10, before)])).not.toContain(id);
    },
  );
  test('mostra os dias e valores usados', () => {
    const [now, before] = cases['nap-length'];
    const [insight] = findInsights([...days(1, 7, now), ...days(8, 14, before)], TODAY, TZ);
    expect(insight).toMatchObject({
      types: ['sleep'],
      title: 'Sonecas mais curtas',
      text: 'A duração típica da soneca passou de 1 h 20 min para 40 min.',
    });
    expect(insight?.recent).toHaveLength(7);
    expect(insight?.recent.at(-1)).toEqual({ date: '2026-06-14', value: '40 min' });
    expect(insight?.previous[0]).toEqual({ date: '2026-06-01', value: '1 h 20 min' });
  });
  test('dormir depois da meia-noite conta como mais tarde, e não mais cedo', () => {
    const events = [
      ...days(1, 7, (d) => [sleep(d - 1, '00:30', 400, 'night')]),
      ...days(8, 14, (d) => [sleep(d, '23:00', 400, 'night')]),
    ];
    const found = findInsights(events, TODAY, TZ).find(({ id }) => id === 'bedtime');
    expect(found?.title).toBe('Dormindo mais tarde');
    expect(found?.text).toContain('23:00 para 00:30');
  });
  test('hoje não entra', () =>
    expect(
      ids([...days(0, 0, () => [bottle(0, '01:00')]), ...days(1, 14, (d) => [bottle(d, '08:00')])]),
    ).toEqual([]));
  test('dispensada some por 14 dias', () => {
    const [now, before] = cases.feeds;
    const found = findInsights([...days(1, 7, now), ...days(8, 14, before)], TODAY, TZ);
    expect(visibleInsights(found, {}, TODAY)).toHaveLength(1);
    expect(visibleInsights(found, { feeds: '2026-06-02' }, TODAY)).toHaveLength(0);
    expect(visibleInsights(found, { feeds: '2026-06-01' }, TODAY)).toHaveLength(1);
  });
});
