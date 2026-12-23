import { describe, expect, test } from 'vitest';
import type { BabyRecord } from '../events/event';
import { fromLocal } from '../time/clock';
import { parseQuick, QUICK_EXAMPLES } from './parse';

const TZ = 'America/Sao_Paulo';
const at = (local: string) => {
  const value = fromLocal(local, TZ);
  if (value === null) throw new Error(local);
  return value;
};
/** Quarta, 15:20. */
const NOW = at('2026-06-10T15:20');
const today = (clock: string) => at(`2026-06-10T${clock}`);
const yesterday = (clock: string) => at(`2026-06-09T${clock}`);

const parse = (text: string, extra = {}, now = NOW) =>
  parseQuick(
    text,
    { now, timeZone: TZ, lastMilk: null, activities: ['Natação'], ...extra },
    ({ startAt, endAt, night }): BabyRecord => ({
      type: 'sleep',
      startAt,
      endAt,
      note: null,
      data: { kind: night ? 'night' : 'nap', kindSource: 'auto', wakings: {} },
    }),
  );
const ok = (text: string, extra = {}, now = NOW) => {
  const result = parse(text, extra, now);
  if (!result.ok) throw new Error(`${text}: ${result.question}`);
  return result;
};

describe('registro por texto', () => {
  test.each<[string, object]>([
    [
      'mamou 120 ml de fórmula às 14h',
      { type: 'bottle', startAt: today('14:00'), data: { amountMl: 120, milk: 'formula' } },
    ],
    [
      'Mamadeira de 90ml de leite materno há 20 min',
      { type: 'bottle', startAt: today('15:00'), data: { amountMl: 90, milk: 'breast' } },
    ],
    ['dormiu das 13h às 14h10', { type: 'sleep', startAt: today('13:00'), endAt: today('14:10') }],
    ['soneca das 13:05 às 14:20', { startAt: today('13:05'), endAt: today('14:20') }],
    ['dormiu às 13h por 40 min', { startAt: today('13:00'), endAt: today('13:40') }],
    ['dormiu às 13h por 1h20', { startAt: today('13:00'), endAt: today('14:20') }],
    [
      'dormiu das 2h às 3h da tarde',
      { type: 'sleep', startAt: today('14:00'), endAt: today('15:00') },
    ],
    [
      'dormiu ontem das 21h às 6h da manhã',
      { type: 'sleep', startAt: yesterday('21:00'), endAt: today('06:00') },
    ],
    [
      'peito esquerdo 10 min às 9h da manhã',
      { type: 'nursing', startAt: today('09:00'), endAt: today('09:10') },
    ],
    [
      'xixi e cocô agora',
      { type: 'diaper', startAt: NOW, data: expect.objectContaining({ pee: true, poop: true }) },
    ],
    ['fralda com cocô às 08:15', { type: 'diaper', startAt: today('08:15') }],
    ['ontem às 22h xixi', { type: 'diaper', startAt: yesterday('22:00') }],
    ['penico não fez nada', { type: 'potty', data: { pee: false, poop: false } }],
    ['temperatura 37,5 na axila', { type: 'temperature', data: { tenths: 375, site: 'axillary' } }],
    [
      'pesou 7,45 kg',
      { type: 'measurement', data: { weightG: 7450, heightMm: null, headMm: null } },
    ],
    [
      'altura 65,5 cm',
      { type: 'measurement', data: { weightG: null, heightMm: 655, headMm: null } },
    ],
    ['perímetro da cabeça 42 cm', { data: { weightG: null, heightMm: null, headMm: 420 } }],
    [
      'ordenha 110 ml às 10:30',
      {
        type: 'pumping',
        startAt: today('10:30'),
        data: { leftMl: null, rightMl: null, totalMl: 110 },
      },
    ],
    ['bruços às 10:00 por 5 minutos', { type: 'tummyTime', endAt: today('10:05') }],
    ['tomou banho às 11h', { type: 'activity', data: { kind: 'bath', name: null } }],
    [
      'natação às 10:00 por 30 min',
      { type: 'activity', endAt: today('10:30'), data: { kind: 'custom', name: 'Natação' } },
    ],
    [
      'comeu maçã e mingau de aveia às 12h',
      {
        type: 'solids',
        startAt: today('12:00'),
        data: expect.objectContaining({
          foods: [
            { name: 'maçã', acceptance: null },
            { name: 'mingau de aveia', acceptance: null },
          ],
        }),
      },
    ],
  ])('entende %j', (text, expected) => expect(ok(text).record).toMatchObject(expected));

  test('os exemplos mostrados na tela funcionam', () => {
    for (const example of QUICK_EXAMPLES) expect(ok(example).ignored).toEqual([]);
  });

  test.each([
    ['', 'Não entendi'],
    ['blá blá', 'Não entendi'],
    ['mamou', 'peito ou na mamadeira'],
    ['mamou às 14h', 'peito ou na mamadeira'],
    ['mamadeira às 14h', 'Quantos ml'],
    ['mamadeira 120 ml às 14h', 'Qual leite'],
    ['mamadeira 120 ml de fórmula às 3h', 'manhã ou da tarde'],
    ['xixi às 18h', 'ainda não chegou'],
    ['xixi às 29h', 'horário'],
    ['dormiu', 'início e o fim'],
    ['dormiu às 13h', 'início e o fim'],
    ['dormiu das 14h às 13h', 'antes do início'],
    ['dormiu às 15h por 2h', 'não terminou'],
    ['peito 10 min às 13h', 'Qual lado'],
    ['peito esquerdo e direito às 13h por 10 min', 'dois lados'],
    ['dormiu das 13h às 14h e fez xixi', 'mais de um registro'],
    ['não dormiu', 'sem "não"'],
    ['temperatura 37,5', 'Onde mediu'],
    ['temperatura 60 na axila', 'fora do que é aceito'],
    ['pesou 7,4', 'unidade'],
    ['remédio 5 ml às 14h', 'use o botão Remédio'],
    ['vitamina 2 gotas', 'use o botão Remédio'],
    ['mamadeira 900 ml de fórmula agora', 'fora do que é aceito'],
    ['xixi ontem', 'A que horas'],
  ])('pergunta em vez de adivinhar: %j', (text, question) => {
    const result = parse(text);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.question).toContain(question);
  });

  test('diz o que completou e o que não usou', () => {
    expect(ok('xixi').assumed).toEqual(['horário de agora']);
    expect(ok('xixi agora').assumed).toEqual([]);
    const bottle = ok('mamadeira 120 ml às 14h muito rápido', { lastMilk: 'formula' });
    expect(bottle.assumed).toEqual(['mesmo leite da última mamadeira']);
    expect(bottle.ignored).toEqual(['muito', 'rapido']);
  });

  test('de madrugada, "3h" só pode ser a que já passou', () => {
    const night = today('05:00');
    expect(ok('xixi às 3h', {}, night).record.startAt).toBe(today('03:00'));
  });

  test('frase enorme é cortada e não trava', () => {
    expect(parse('xixi '.repeat(5000)).ok).toBe(true);
  });
});
