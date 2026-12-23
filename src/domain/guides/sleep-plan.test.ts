import { expect, test } from 'vitest';
import { sleepPlanSchema } from './sleep-plan';
test('plano guardado: data inválida recusa, passo desconhecido é ignorado', () => {
  const plan = { goal: 'settle', startedOn: '2026-12-01', done: ['safe', 'antigo'] };
  expect(sleepPlanSchema.parse(plan).done).toEqual(['safe']);
  expect(sleepPlanSchema.safeParse({ ...plan, startedOn: 'x' }).success).toBe(false);
});
