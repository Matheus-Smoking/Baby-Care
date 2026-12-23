import { describe, expect, test } from 'vitest';
import { recordSchema, type BabyEvent, type Food, type Symptom } from '../events/event';
import { parseDecimal, sameNameKey } from '../events/names';
import { allergenReport, foodHistory, isSevere } from '../feeding/foods';
import {
  checkMilestone,
  currentGroup,
  isReference,
  MILESTONE_GROUPS,
  milestoneIdSchema,
} from '../milestones/milestones';
import { HOUR } from '../time/clock';
import { closeDoses, lastDose, needsAttention, repeatWarning, upcomingDoses } from './health';

const NOW = Date.UTC(2026, 5, 10, 15);
let n = 0;
const base = (startAt: number) => ({
  id: `e${n++}`,
  startAt,
  endAt: null,
  note: null,
  createdBy: 'a',
  createdAt: 0,
});
const dose = (hoursAgo: number, name = 'Remédio A', nextIn: number | null = null) =>
  ({
    ...base(NOW - hoursAgo * HOUR),
    type: 'medicine',
    data: { name, dose: 2.5, unit: 'ml', nextAt: nextIn === null ? null : NOW + nextIn * HOUR },
  }) satisfies BabyEvent;
const meal = (hoursAgo: number, names: string[], symptoms: Symptom[] = []) =>
  ({
    ...base(NOW - hoursAgo * HOUR),
    type: 'solids',
    data: {
      foods: names.map((name): Food => ({ name, acceptance: null })),
      symptoms,
      photo: false,
    },
  }) satisfies BabyEvent;

describe('remédio', () => {
  test('acha a última dose mesmo com o nome escrito de outro jeito', () => {
    const list = [dose(30), dose(3, 'remedio  a'), dose(1, 'Outro')];
    expect(lastDose('REMÉDIO A', list, NOW)?.id).toBe(list[1]?.id);
    expect(lastDose('Remédio A', list, NOW, list[1]?.id)?.id).toBe(list[0]?.id);
    expect(lastDose('Remédio A', list, NOW - 10 * HOUR)?.id).toBe(list[0]?.id);
    expect(lastDose('', list, NOW)).toBeNull();
    expect(lastDose('Remédio B', list, NOW)).toBeNull();
  });
  test('pede confirmação antes do horário informado e no mesmo dia', () => {
    expect(repeatWarning(dose(3, 'A', 2), NOW)).toBe('before-next');
    expect(repeatWarning(dose(30, 'A', 2), NOW)).toBe('before-next');
    expect(repeatWarning(dose(3, 'A', -1), NOW)).toBe('same-day');
    expect(repeatWarning(dose(23.9), NOW)).toBe('same-day');
    expect(repeatWarning(dose(24), NOW)).toBeNull();
    expect(repeatWarning(null, NOW)).toBeNull();
  });
  test('doses de duas pessoas ao mesmo tempo viram aviso para a família', () => {
    const both = [dose(2), dose(1.9, 'remedio a'), dose(1.8, 'Outro')];
    expect(closeDoses(both, NOW - 24 * HOUR)).toMatchObject([
      { first: { id: both[0]?.id }, second: { id: both[1]?.id } },
    ]);
    expect(closeDoses(both, NOW)).toEqual([]);
    expect(closeDoses([dose(9), dose(1)], 0)).toEqual([]);
    expect(closeDoses([dose(9, 'A', 1), dose(1, 'A')], 0)).toHaveLength(1);
  });
  test('próximo horário vale só para a dose mais recente', () => {
    expect(upcomingDoses([dose(9, 'A', 5), dose(1, 'A')], NOW)).toEqual([]);
    const list = [dose(2, 'A', 4), dose(1, 'B', 3), dose(40, 'C', -20)];
    expect(upcomingDoses(list, NOW).map((m) => m.data.name)).toEqual(['B', 'A']);
  });
});

test('alerta de temperatura só antes dos 3 meses e fora dos limites da fonte', () => {
  expect(needsAttention(381, '2026-04-01', '2026-06-10')).toBe(true);
  expect(needsAttention(380, '2026-04-01', '2026-06-10')).toBe(false);
  expect(needsAttention(355, '2026-04-01', '2026-06-10')).toBe(false);
  expect(needsAttention(354, '2026-04-01', '2026-06-10')).toBe(true);
  expect(needsAttention(390, '2026-03-10', '2026-06-09')).toBe(true);
  expect(needsAttention(390, '2026-03-10', '2026-06-10')).toBe(false);
});

describe('alimentos', () => {
  test('nomes equivalentes contam juntos', () => {
    expect(sameNameKey(' Maçãs ')).toBe(sameNameKey('maca'));
    expect(sameNameKey('Limões')).toBe(sameNameKey('limão'));
    expect(sameNameKey('Pão')).not.toBe(sameNameKey('Pé'));
    expect(sameNameKey('Arroz')).toBe('arroz');
  });
  test('conta refeições, e não menções; editar corrige', () => {
    const first = meal(50, ['Banana', 'banana']);
    const second = meal(20, ['Bananas', 'Ovo'], ['rash']);
    expect(foodHistory([second, first])).toMatchObject([
      { name: 'Bananas', times: 2, withSymptoms: 1, firstAt: first.startAt },
      { name: 'Ovo', times: 1, withSymptoms: 1 },
    ]);
    expect(foodHistory([first])).toMatchObject([{ times: 1, withSymptoms: 0 }]);
  });
  test('relatório de alergênicos agrupa pelo nome e não confunde leites', () => {
    const report = allergenReport([
      meal(9, ['Ovo cozido', 'Omelete'], ['rash']),
      meal(8, ['Leite de coco', 'Leite materno']),
      meal(7, ['Pasta de amendoim', 'Pães']),
    ]);
    const times = Object.fromEntries(report.map((g) => [g.name, g.times]));
    expect(times).toMatchObject({ Ovo: 1, 'Leite de vaca': 0, Amendoim: 1, Trigo: 1, Peixe: 0 });
    expect(report.find((g) => g.name === 'Ovo')?.withSymptoms).toBe(1);
  });
  test('sinais graves', () => {
    expect(isSevere(['rash', 'vomiting', 'diarrhea', 'other'])).toBe(false);
    for (const sign of ['swelling', 'breathing', 'cough', 'drowsy'] as const)
      expect(isSevere([sign])).toBe(true);
  });
});

test.each([
  ['7,45', 7.45],
  ['7.45', 7.45],
  [' 38 ', 38],
  ['7,4,5', null],
  ['-1', null],
  ['', null],
  ['1e3', null],
])('número %j', (text, value) => expect(parseDecimal(text)).toBe(value));

describe('limites dos registros', () => {
  const accepts = (type: string, data: object) =>
    recordSchema.safeParse({ type, startAt: NOW, endAt: null, note: null, data }).success;
  const none = { weightG: null, heightMm: null, headMm: null };
  const medicine = { name: 'A', dose: 0.5, unit: 'ml', nextAt: null };
  test.each([
    ['measurement', { ...none, weightG: 300 }, true],
    ['measurement', { ...none, weightG: 299 }, false],
    ['measurement', none, false],
    ['temperature', { tenths: 450, site: 'oral' }, true],
    ['temperature', { tenths: 451, site: 'oral' }, false],
    ['temperature', { tenths: 375, site: 'testa' }, false],
    ['medicine', medicine, true],
    ['medicine', { ...medicine, dose: 0 }, false],
    ['medicine', { ...medicine, nextAt: 0 }, false],
    ['medicine', { ...medicine, name: ' ' }, false],
    ['medicine', { ...medicine, unit: 'colher' }, false],
    ['solids', { foods: [], symptoms: [], photo: false }, false],
  ])('%s %j', (type, data, ok) => expect(accepts(type, data)).toBe(ok));
});

describe('marcos', () => {
  const items = MILESTONE_GROUPS.flatMap((g) => g.items);
  test('faixas seguidas, quatro marcos em cada, identificadores únicos e aceitos pelo banco', () => {
    MILESTONE_GROUPS.forEach((group, i) => {
      expect(group.items).toHaveLength(4);
      expect(group.from).toBe(MILESTONE_GROUPS[i - 1]?.to ?? 0);
    });
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const { id } of items) {
      expect(milestoneIdSchema.safeParse(id).success).toBe(true);
      // Um identificador gerado pelo Firestore tem 20 letras e números, sem hífen.
      expect(/^[A-Za-z0-9]{20}$/.test(id)).toBe(false);
    }
    expect(isReference('rola')).toBe(true);
    expect(isReference('x')).toBe(false);
  });
  test('faixa atual pela idade, corrigida em prematuros', () => {
    expect(currentGroup({ birthDate: '2026-01-10', dueDate: null }, '2026-06-10')?.from).toBe(4);
    expect(
      currentGroup({ birthDate: '2026-01-10', dueDate: '2026-03-20' }, '2026-06-10')?.from,
    ).toBe(2);
    expect(currentGroup({ birthDate: '2020-01-10', dueDate: null }, '2026-06-10')).toBeNull();
    expect(currentGroup({ birthDate: '2026-07-01', dueDate: null }, '2026-06-10')).toBeNull();
  });
  test('data entre o nascimento e hoje; nome obrigatório só na conquista livre', () => {
    const check = (title: string | null, date: string) =>
      Object.keys(checkMilestone({ title, achievedOn: date }, '2026-01-10', '2026-06-10'));
    expect(check(null, '2026-01-10')).toEqual([]);
    expect(check(null, '2026-06-10')).toEqual([]);
    expect(check(null, '2026-06-11')).toEqual(['achievedOn']);
    expect(check(null, '2026-01-09')).toEqual(['achievedOn']);
    expect(check(' ', '')).toEqual(['title', 'achievedOn']);
  });
});
