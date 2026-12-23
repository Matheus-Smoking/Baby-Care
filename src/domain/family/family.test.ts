import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { addMonths, civilDateAt, daysBetween, isCivilDate } from '../time/civil-date';
import { ageOn, correctedAgeOn, formatAge } from './age';
import { checkChild } from './child';

const date = fc
  .integer({ min: 0, max: 20_000 })
  .map((day) => new Date(day * 86_400_000).toISOString().slice(0, 10));

describe('data civil', () => {
  test.each(['2026-02-29', '2026-13-01', '2026-00-10', '2026-1-1', '', '0000-00-00'])(
    'recusa "%s"',
    (value) => expect(isCivilDate(value)).toBe(false),
  );
  test('aceita 29/02 em ano bissexto', () => expect(isCivilDate('2028-02-29')).toBe(true));
  test('mês curto usa o último dia', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
    expect(addMonths('2025-11-30', 3)).toBe('2026-02-28');
  });
  test('hoje depende do fuso', () => {
    const now = Date.UTC(2026, 0, 1, 2, 30);
    expect(civilDateAt(now, 'America/Sao_Paulo')).toBe('2025-12-31');
    expect(civilDateAt(now, 'UTC')).toBe('2026-01-01');
    expect(civilDateAt(Date.UTC(2026, 2, 29, 0, 30), 'Europe/Lisbon')).toBe('2026-03-29');
  });
});

describe('idade', () => {
  test.each([
    ['2026-01-31', '2026-02-28', 1, 0],
    ['2026-01-31', '2026-03-30', 1, 30],
    ['2026-01-31', '2026-03-31', 2, 0],
    ['2024-02-29', '2025-02-28', 12, 0],
    ['2025-12-31', '2026-01-01', 0, 1],
  ])('de %s a %s: %i meses e %i dias', (birth, today, months, days) =>
    expect(ageOn(birth, today)).toMatchObject({ months, days }),
  );

  test('meses e dias sempre recompõem a data de hoje', () => {
    fc.assert(
      fc.property(date, fc.integer({ min: 0, max: 2500 }), (birth, elapsed) => {
        const today = civilDateAt(Date.parse(birth) + elapsed * 86_400_000, 'UTC');
        const age = ageOn(birth, today);
        expect(age.totalDays).toBe(elapsed);
        expect(age.days).toBeGreaterThanOrEqual(0);
        expect(age.days).toBeLessThan(31);
        expect(daysBetween(addMonths(birth, age.months), today)).toBe(age.days);
        expect(daysBetween(addMonths(birth, age.months + 1), today)).toBeLessThan(0);
      }),
    );
  });

  test.each([
    ['2026-01-01', 'nasceu hoje'],
    ['2026-01-02', '1 dia'],
    ['2026-01-14', '13 dias'],
    ['2026-01-15', '2 semanas'],
    ['2026-02-15', '6 semanas e 3 dias'],
    ['2026-03-25', '11 semanas e 6 dias'],
    ['2026-03-26', '2 meses e 25 dias'],
    ['2026-05-01', '4 meses'],
    ['2028-01-01', '2 anos'],
    ['2029-02-10', '3 anos e 1 mês'],
  ])('em %s: %s', (today, text) => expect(formatAge(ageOn('2026-01-01', today))).toBe(text));
});

describe('idade corrigida', () => {
  const preterm = { birthDate: '2026-01-01', dueDate: '2026-03-01' };
  test('conta a partir da data prevista', () =>
    expect(correctedAgeOn(preterm, '2026-05-01')).toMatchObject({
      kind: 'corrected',
      age: { months: 2, days: 0 },
    }));
  test('antes da data prevista não há idade', () =>
    expect(correctedAgeOn(preterm, '2026-02-28').kind).toBe('before-due-date'));
  test('não se aplica a termo, sem data ou após 24 meses', () => {
    expect(correctedAgeOn({ ...preterm, dueDate: null }, '2026-05-01').kind).toBe('not-applicable');
    expect(correctedAgeOn({ ...preterm, dueDate: '2026-01-22' }, '2026-05-01').kind).toBe(
      'not-applicable',
    );
    expect(correctedAgeOn({ ...preterm, dueDate: '2026-01-23' }, '2026-05-01').kind).toBe(
      'corrected',
    );
    expect(correctedAgeOn(preterm, '2028-01-01').kind).toBe('not-applicable');
  });
});

describe('cadastro da criança', () => {
  const draft = { name: ' Bebê ', birthDate: '2026-01-01', dueDate: '', sexForCurves: '' as const };
  test('limpa o nome e guarda opcionais como nulos', () =>
    expect(checkChild(draft, '2026-02-01')).toEqual({
      ok: true,
      details: { name: 'Bebê', birthDate: '2026-01-01', dueDate: null, sexForCurves: null },
    }));
  test('nascer hoje é válido', () => expect(checkChild(draft, '2026-01-01').ok).toBe(true));
  test.each([
    [{ name: '  ' }, 'name'],
    [{ name: 'a'.repeat(41) }, 'name'],
    [{ birthDate: '' }, 'birthDate'],
    [{ birthDate: '2026-02-02' }, 'birthDate'],
    [{ dueDate: '2026-06-01' }, 'dueDate'],
    [{ dueDate: '2025-11-01' }, 'dueDate'],
  ])('%j aponta erro em %s', (change, field) => {
    const result = checkChild({ ...draft, ...change }, '2026-02-01');
    expect(result).toMatchObject({ ok: false, errors: { [field]: expect.any(String) as string } });
  });
});
