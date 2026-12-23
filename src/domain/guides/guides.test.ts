import { describe, expect, test } from 'vitest';
import { GUIDES, SOURCES } from './guides';
import { answerPlan, BASICS, CONCERNS, goalSchema, reviewDue, stepsOf } from './sleep-plan';

describe('guias', () => {
  test('todo guia tem pontos e fonte com endereço seguro', () => {
    for (const { points, sources } of GUIDES) {
      expect(points.length).toBeGreaterThan(0);
      expect(sources.length).toBeGreaterThan(0);
      for (const source of sources) expect(SOURCES[source].url).toMatch(/^https:\/\//);
    }
  });
});

describe('plano de sono', () => {
  test('sinal relevante interrompe, em qualquer idade e objetivo', () => {
    for (const goal of goalSchema.options)
      for (const { id, urgent } of CONCERNS)
        for (const months of [1, 8, 30])
          expect(answerPlan(months, [id], goal).kind).toBe(urgent ? 'urgent' : 'doctor');
    expect(answerPlan(8, ['fever', 'breathing'], 'naps').kind).toBe('urgent');
  });
  test.each([
    [0, 'too-young'],
    [3, 'too-young'],
    [4, 'plan'],
    [23, 'plan'],
    [24, 'too-old'],
  ])('aos %i meses: %s', (months, kind) =>
    expect(answerPlan(months, [], 'settle').kind).toBe(kind),
  );
  test('todo passo tem motivo e fonte, e o sono seguro vem primeiro', () => {
    for (const steps of [...goalSchema.options.map(stepsOf), BASICS]) {
      expect(steps[0]?.id).toBe('safe');
      expect(new Set(steps.map(({ id }) => id)).size).toBe(steps.length);
      for (const { reason, source } of steps) {
        expect(reason).not.toBe('');
        expect(SOURCES[source]).toBeDefined();
      }
    }
  });
  test('revisão depois de 7 dias', () => {
    const plan = { goal: 'settle' as const, startedOn: '2026-06-01', done: [] };
    expect(reviewDue(plan, '2026-06-07')).toBe(false);
    expect(reviewDue(plan, '2026-06-08')).toBe(true);
  });
});
