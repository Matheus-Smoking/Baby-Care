import { describe, expect, test } from 'vitest';
import { PEAK, soundLoop, SOUNDS } from './noise';

/** Gerador fixo, para o teste ser repetível. */
function seeded(seed = 7) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}
const RATE = 8000;

describe('sons', () => {
  test.each(SOUNDS)('%s: dentro do limite, sem desvio e sem estalo na emenda', (sound) => {
    const loop = soundLoop(sound, RATE, seeded());
    expect(loop).toHaveLength(12 * RATE);
    let peak = 0;
    let sum = 0;
    let step = 0;
    for (let i = 0; i < loop.length; i += 1) {
      const value = loop[i] ?? NaN;
      peak = Math.max(peak, Math.abs(value));
      sum += value;
      if (i > 0) step = Math.max(step, Math.abs(value - (loop[i - 1] ?? NaN)));
    }
    expect(peak).toBeCloseTo(PEAK, 5);
    expect(Math.abs(sum / loop.length)).toBeLessThan(0.001);
    // O salto da última para a primeira amostra não passa do que já acontece no meio do som.
    expect(Math.abs((loop.at(-1) ?? NaN) - (loop[0] ?? NaN))).toBeLessThanOrEqual(step);
  });
  test('marrom e rosa mudam mais devagar que o branco', () => {
    const roughness = (sound: 'white' | 'pink' | 'brown') => {
      const loop = soundLoop(sound, RATE, seeded());
      let change = 0;
      let power = 0;
      for (let i = 1; i < loop.length; i += 1) {
        change += ((loop[i] ?? 0) - (loop[i - 1] ?? 0)) ** 2;
        power += (loop[i] ?? 0) ** 2;
      }
      return change / power;
    };
    expect(roughness('brown')).toBeLessThan(roughness('pink'));
    expect(roughness('pink')).toBeLessThan(roughness('white'));
  });
});
