import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import type { BabyEvent, MeasurementData } from '../events/event';
import {
  formatPercentile,
  growthAge,
  growthSeries,
  isUnlikely,
  lmsAt,
  percentile,
  valueAt,
  zScore,
} from './growth';
import { WHO_LMS, type Lms } from './who-lms';

const TZ = 'America/Sao_Paulo';
const measure = (date: string, data: Partial<MeasurementData>): BabyEvent<'measurement'> => ({
  id: date,
  type: 'measurement',
  startAt: Date.parse(`${date}T12:00:00-03:00`),
  endAt: null,
  note: null,
  createdBy: 'a',
  createdAt: 0,
  data: { weightG: null, heightMm: null, headMm: null, ...data },
});
const boys = { weight: WHO_LMS.weight.male, length: WHO_LMS.length.male, head: WHO_LMS.head.male };
const child = (birthDate: string, dueDate: string | null = null) => ({ birthDate, dueDate });

describe('fórmula', () => {
  test('exemplo publicado pelo CDC: menino de 9 meses com 9,7 kg na tabela americana', () => {
    // Só confere a conta: os parâmetros são da tabela CDC 2000, e não os usados no aplicativo.
    const z = zScore(9.7, [-0.1600954, 9.476500305, 0.11218624]);
    expect(z).toBeCloseTo(0.207, 3);
    expect(percentile(z)).toBeCloseTo(58, 0);
  });
  test('com L igual a zero usa o logaritmo', () => {
    const lms: Lms = [0, 10, 0.1];
    expect(zScore(10, lms)).toBe(0);
    expect(valueAt(zScore(12, lms), lms)).toBeCloseTo(12, 9);
  });
  test.each([
    [-1.6448536, 5],
    [0, 50],
    [0.6744898, 75],
    [1.8807936, 97],
  ])('z %f é o percentil %i', (z, expected) => expect(percentile(z)).toBeCloseTo(expected, 4));
});

describe('tabelas da OMS', () => {
  // Percentis 5, 50 e 95 impressos nos mesmos arquivos oficiais de onde vieram L, M e S.
  test.each([
    ['weight', 'male', 0, 2.603994, 3.3464, 4.214527],
    ['weight', 'female', 12, 7.342376, 8.9481, 10.99531],
    ['length', 'male', 24, 82.79087, 87.8161, 92.84133],
    ['head', 'female', 12, 42.66112, 44.8965, 47.13188],
  ] as const)('%s %s aos %i meses', (kind, sex, month, p5, p50, p95) => {
    const lms = lmsAt(WHO_LMS[kind][sex], month);
    if (!lms) throw new Error('fora da tabela');
    expect(valueAt(-1.6448536, lms)).toBeCloseTo(p5, 4);
    expect(valueAt(0, lms)).toBeCloseTo(p50, 4);
    expect(valueAt(1.6448536, lms)).toBeCloseTo(p95, 4);
  });
  test('as seis tabelas têm 25 meses, com medianas que só crescem', () => {
    for (const table of Object.values(WHO_LMS))
      for (const rows of Object.values(table)) {
        expect(rows).toHaveLength(25);
        rows.slice(1).forEach(([, m], i) => expect(m).toBeGreaterThan(rows[i]?.[1] ?? NaN));
      }
  });
  test('entre dois meses interpola; fora de 0 a 24, não inventa', () => {
    const rows = WHO_LMS.weight.male;
    expect(lmsAt(rows, 1)).toEqual(rows[1]);
    expect(lmsAt(rows, 24)).toEqual(rows[24]);
    expect(lmsAt(rows, 1.5)?.[1]).toBeCloseTo(((rows[1]?.[1] ?? 0) + (rows[2]?.[1] ?? 0)) / 2, 9);
    expect(lmsAt(rows, 24.01)).toBeNull();
    expect(lmsAt(rows, -0.01)).toBeNull();
  });
  test('ida e volta em qualquer idade', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 24, noNaN: true }),
        fc.double({ min: -3, max: 3, noNaN: true }),
        (months, z) => {
          const lms = lmsAt(WHO_LMS.head.female, months);
          if (!lms) throw new Error('fora da tabela');
          expect(zScore(valueAt(z, lms), lms)).toBeCloseTo(z, 6);
        },
      ),
    );
  });
});

describe('idade e série', () => {
  test('prematuro usa a idade corrigida; antes da data prevista não há curva', () => {
    const early = child('2026-01-01', '2026-03-01');
    expect(growthAge(early, '2026-02-01')).toBeNull();
    expect(growthAge(early, '2026-05-01')).toBeCloseTo(61 / 30.4375, 6);
    expect(growthAge(child('2026-01-01'), '2026-03-03')).toBeCloseTo(61 / 30.4375, 6);
    expect(growthAge(child('2026-01-01'), '2025-12-31')).toBeNull();
  });
  test('ordena por data, ignora medida ausente e calcula o percentil', () => {
    const events = [
      measure('2026-03-01', { weightG: 5000 }),
      measure('2026-01-01', { weightG: 3346 }),
      measure('2026-02-01', { headMm: 370 }),
    ];
    const series = growthSeries('weight', events, child('2026-01-01'), boys, TZ);
    expect(series.map((p) => p.value)).toEqual([3.346, 5]);
    expect(series[0]?.percentile).toBeCloseTo(50, 0);
    const bare = growthSeries('weight', events, child('2026-01-01'), null, TZ);
    expect(bare.every((p) => p.percentile === null)).toBe(true);
  });
  test('extremos não ganham precisão falsa', () =>
    expect([0.2, 41.6, 99.7].map(formatPercentile)).toEqual(['abaixo de 1', '42', 'acima de 99']));
});

test('confirma só a mudança improvável em relação à medida anterior', () => {
  const others = [measure('2026-02-01', { weightG: 4000, heightMm: 540, headMm: 370 })];
  const at = Date.parse('2026-03-01T12:00:00-03:00');
  const data = (part: Partial<MeasurementData>) => measure('x', part).data;
  expect(isUnlikely(data({ weightG: 4900 }), at, others)).toBe(false);
  expect(isUnlikely(data({ weightG: 9400 }), at, others)).toBe(true);
  expect(isUnlikely(data({ heightMm: 450 }), at, others)).toBe(true);
  expect(isUnlikely(data({ headMm: 500 }), at, others)).toBe(true);
  expect(isUnlikely(data({ weightG: 9400 }), at, [])).toBe(false);
});
