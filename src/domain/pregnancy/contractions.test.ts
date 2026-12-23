import { expect, test } from 'vitest';
import type { BabyEvent } from '../events/event';
import { MINUTE } from '../time/clock';
import { contractionRows } from './contractions';

const contraction = (id: string, start: number, minutes = 1): BabyEvent<'contraction'> => ({
  id,
  type: 'contraction',
  startAt: start * MINUTE,
  endAt: (start + minutes) * MINUTE,
  note: null,
  createdBy: 'a',
  createdAt: 0,
  data: {},
});

test('intervalo vai de início a início, e outra sessão recomeça', () => {
  const rows = contractionRows([
    contraction('c', 12, 2),
    contraction('a', 0),
    contraction('b', 6),
    contraction('d', 500),
  ]);
  expect(rows.map(({ event, interval, duration }) => [event.id, interval, duration])).toEqual([
    ['d', null, MINUTE],
    ['c', 6 * MINUTE, 2 * MINUTE],
    ['b', 6 * MINUTE, MINUTE],
    ['a', null, MINUTE],
  ]);
});
