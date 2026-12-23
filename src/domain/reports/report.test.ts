import { describe, expect, test } from 'vitest';
import type { BabyEvent } from '../events/event';
import { dayTotals, feedCount } from '../events/summary';
import { dayEntries } from '../events/timeline';
import { sleepStats } from '../sleep/stats';
import { addDays } from '../time/civil-date';
import { datesOf, periodLabel, periodOf, shift, weekday } from '../time/period';
import { compareReports } from './report';

const TZ = 'America/Sao_Paulo';
const TODAY = '2026-06-15';
const at = (date: string, clock: string) => Date.parse(`${date}T${clock}:00-03:00`);
let n = 0;
const base = () => ({ id: `e${n++}`, note: null, createdBy: 'a', createdAt: 0 });
const night = (date: string): BabyEvent<'sleep'> => ({
  ...base(),
  type: 'sleep',
  startAt: at(date, '20:00'),
  endAt: at(addDays(date, 1), '06:00'),
  data: { kind: 'night', kindSource: 'auto', wakings: {} },
});
const bottle = (date: string, amountMl: number): BabyEvent<'bottle'> => ({
  ...base(),
  type: 'bottle',
  startAt: at(date, '10:00'),
  endAt: null,
  data: { amountMl, milk: 'formula' },
});
const meal = (date: string): BabyEvent<'solids'> => ({
  ...base(),
  type: 'solids',
  startAt: at(date, '12:00'),
  endAt: null,
  data: { foods: [{ name: 'Banana', acceptance: null }], symptoms: [], photo: false },
});

describe('relatório', () => {
  const events = [
    night('2026-06-10'),
    night('2026-06-12'),
    bottle('2026-06-12', 100),
    meal('2026-06-12'),
    bottle('2026-06-14', 140),
    bottle('2026-06-03', 60),
    bottle(TODAY, 900),
  ];
  const { current, previous } = compareReports(events, TODAY, 7, TZ);

  test('compara períodos de mesma duração, sem o dia de hoje', () => {
    expect(current.days.map((d) => d.date)).toEqual(
      datesOf({ first: '2026-06-08', last: '2026-06-14' }),
    );
    expect(previous.days[0]?.date).toBe('2026-06-01');
    expect(previous.days.at(-1)?.date).toBe('2026-06-07');
    expect(previous.bottleMlPerDay).toBe(60);
  });
  test('média só dos dias com registro, e cobertura à parte', () => {
    expect(current.coverage).toEqual({ sleep: 4, feeding: 2, diaper: 0 });
    expect(current.feedsPerDay).toBe(1.5);
    expect(current.bottleMlPerDay).toBe(120);
    expect(current.changesPerDay).toBeNull();
  });
  test('mesmos números da tela Sono e do resumo do dia', () => {
    const sleeps = events.filter((e) => e.type === 'sleep');
    expect(current.sleep).toEqual(sleepStats(sleeps, TODAY, TZ));
    for (const { date, totals } of current.days)
      expect(totals).toEqual(dayTotals(date, TZ, events, null, 0));
    const recorded = current.sleep.days.reduce((sum, d) => sum + (d.asleep ?? 0), 0);
    expect(current.days.reduce((sum, d) => sum + d.totals.asleep, 0)).toBe(recorded);
    expect(feedCount(dayTotals('2026-06-12', TZ, events, null, 0))).toBe(2);
  });
});

describe('período e linha do tempo', () => {
  test('semana de domingo a sábado; mês inteiro, também em fevereiro', () => {
    expect(weekday('2026-06-14')).toBe(0);
    expect(weekday('1969-12-31')).toBe(3);
    expect(periodOf('week', TODAY)).toMatchObject({ first: '2026-06-14', last: '2026-06-20' });
    expect(periodOf('week', '2026-06-14').first).toBe('2026-06-14');
    expect(periodOf('month', '2028-02-10')).toMatchObject({
      first: '2028-02-01',
      last: '2028-02-29',
    });
    expect(periodLabel(periodOf('week', TODAY))).toBe('14/06 a 20/06/2026');
  });
  test('avançar e voltar chega ao mesmo período', () => {
    for (const kind of ['day', 'week', 'month'] as const) {
      const period = periodOf(kind, '2026-01-31');
      const next = periodOf(kind, shift(period, 1));
      expect(next.first).toBe(addDays(period.last, 1));
      expect(periodOf(kind, shift(next, -1))).toEqual(period);
    }
  });
  test('a noite aparece nos dois dias, sempre com aviso de continuidade', () => {
    const events = [night('2026-06-12'), bottle('2026-06-12', 90)];
    expect(dayEntries('2026-06-12', TZ, events, [])).toMatchObject([
      { event: { type: 'sleep' }, continued: false, continues: true },
      { event: { type: 'bottle' }, continued: false, continues: false },
    ]);
    expect(dayEntries('2026-06-13', TZ, events, [])).toMatchObject([
      { continued: true, continues: false },
    ]);
    expect(dayEntries('2026-06-14', TZ, events, [])).toEqual([]);
    expect(dayEntries('2026-06-12', TZ, events, ['bottle', 'diaper'])).toHaveLength(1);
  });
  test('sono que acaba à meia-noite não vaza para o dia seguinte', () => {
    const sleep = { ...night('2026-06-12'), endAt: at('2026-06-13', '00:00') };
    expect(dayEntries('2026-06-12', TZ, [sleep], [])[0]?.continues).toBe(false);
    expect(dayEntries('2026-06-13', TZ, [sleep], [])).toEqual([]);
  });
});
