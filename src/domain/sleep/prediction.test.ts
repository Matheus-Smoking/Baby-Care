import { describe, expect, test } from 'vitest';
import type { BabyEvent, SleepKind, SleepTimer } from '../events/event';
import { addDays } from '../time/civil-date';
import { fromLocal, HOUR, MINUTE } from '../time/clock';
import { typicalAwake } from './awake-range';
import { toBlocks } from './history';
import { baseFor, evaluate, forecast, historyOf } from './prediction';
import {
  AUTOMATIC,
  checkSettings,
  minuteOf,
  sleepSettingsSchema,
  type SleepSettings,
} from './settings';
import { suggestKind } from './sleep';
import { sleepStats } from './stats';

const SP = 'America/Sao_Paulo';
const at = (local: string) => fromLocal(local, SP) ?? NaN;
const TODAY = '2026-06-20';
let id = 0;
const span = (startAt: number, endAt: number, kind: SleepKind): BabyEvent<'sleep'> => ({
  id: `s${id++}`,
  type: 'sleep',
  note: null,
  createdBy: 'a',
  createdAt: 0,
  startAt,
  endAt,
  data: { kind, kindSource: 'auto', wakings: {} },
});
const nap = (from: string, to: string, date = TODAY) =>
  span(at(`${date}T${from}`), at(`${date}T${to}`), 'nap');
const night = (from: string, to: string, date = TODAY) =>
  span(at(`${addDays(date, -1)}T${from}`), at(`${date}T${to}`), 'night');

const born = (days: number, dueDate: string | null = null) => ({
  birthDate: addDays(TODAY, -days),
  dueDate,
});
const base = (days: number, settings = AUTOMATIC) => {
  const found = baseFor(born(days), settings, TODAY);
  if (!found) throw new Error('sem referência');
  return found;
};
const run = (
  sleeps: BabyEvent<'sleep'>[],
  clock: string,
  { days = 180, settings = AUTOMATIC, timer = null as SleepTimer | null } = {},
) => {
  const b = base(days, settings);
  const history = historyOf(toBlocks(sleeps, SP), b);
  const { method } = evaluate(history, b, settings, SP);
  const now = at(`${TODAY}T${clock}`);
  return forecast({ history, timer, base: b, settings, method, timeZone: SP, now });
};
const estimate = (...args: Parameters<typeof run>) => {
  const result = run(...args);
  if (result.kind !== 'estimate') throw new Error(result.kind);
  return result;
};
const timer = (from: string, kind: SleepKind): SleepTimer => ({
  eventId: 'x',
  active: true,
  startAt: at(`${TODAY}T${from}`),
  createdBy: 'a',
  createdAt: 0,
  data: { kind, kindSource: 'auto', wakings: {} },
});

/** Gerador com semente: o mesmo bebê simulado em toda execução. */
function random(seed: number) {
  let state = seed;
  const next = () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
  return (spread: number) => (next() + next() + next() - 1.5) * (2 / 3) * 2 * spread;
}

interface Baby {
  seed: number;
  /** Tempo acordado típico, em minutos, por dia simulado. */
  awake: (day: number) => number;
  noise: number;
  napLength: number;
}
/** Dias inteiros até ontem à noite, terminando hoje de manhã. */
function simulate({ seed, awake, noise, napLength }: Baby, days = 14) {
  const vary = random(seed);
  const sleeps: BabyEvent<'sleep'>[] = [];
  let wokeAt = at(`${addDays(TODAY, -days)}T07:00`);
  for (let day = 0; day < days; day += 1) {
    const bedtime = at(`${addDays(TODAY, day - days)}T18:45`);
    for (;;) {
      const startAt = wokeAt + (awake(day) + vary(noise)) * MINUTE;
      if (startAt > bedtime) {
        const morning = at(`${addDays(TODAY, day - days + 1)}T07:00`) + vary(25) * MINUTE;
        sleeps.push(span(startAt, morning, 'night'));
        wokeAt = morning;
        break;
      }
      wokeAt = startAt + (napLength + vary(15)) * MINUTE;
      sleeps.push(span(startAt, wokeAt, 'nap'));
    }
  }
  return sleeps;
}

const babies: Record<string, Baby> = {
  'igual à referência': { seed: 1, awake: () => 180, noise: 25, napLength: 70 },
  'cansa antes': { seed: 2, awake: () => 135, noise: 20, napLength: 60 },
  'aguenta mais': { seed: 3, awake: () => 225, noise: 25, napLength: 80 },
  'muda de ritmo': { seed: 4, awake: (d) => 130 + d * 6, noise: 20, napLength: 60 },
  'muito irregular': { seed: 5, awake: () => 180, noise: 70, napLength: 60 },
};

describe('qualidade contra a referência por idade (dados simulados)', () => {
  const b = base(182);
  const VARIATIONS = 20;
  const mean = (values: number[]) => values.reduce((x, y) => x + y, 0) / values.length;
  const results = Object.entries(babies).map(([name, baby]) => {
    const runs = Array.from({ length: VARIATIONS }, (_, i) => {
      const sleeps = simulate({ ...baby, seed: baby.seed + i * 977 });
      return evaluate(historyOf(toBlocks(sleeps, SP), b), b, AUTOMATIC, SP);
    });
    return {
      name,
      runs,
      error: mean(runs.map((r) => (r.error ?? NaN) / MINUTE)),
      ageError: mean(runs.map((r) => (r.ageError ?? NaN) / MINUTE)),
      coverage: mean(runs.map((r) => r.coverage ?? NaN)),
      personal: runs.filter((r) => r.method === 'personal').length,
    };
  });
  // Para registrar em docs: MEDIR=1 npx vitest run src/domain/sleep
  test.runIf(process.env.MEDIR)('mostra a medição', () => {
    for (const r of results)
      console.log(
        `${r.name}: erro ${r.error.toFixed(1)} min, tabela ${r.ageError.toFixed(1)} min, ` +
          `na faixa ${(r.coverage * 100).toFixed(0)}%, pessoal em ${r.personal}/${VARIATIONS}`,
      );
  });
  test.each(['cansa antes', 'aguenta mais', 'muda de ritmo'])('%s: supera a tabela', (name) => {
    const r = results.find((x) => x.name === name);
    expect(r?.error ?? Infinity).toBeLessThan(r?.ageError ?? 0);
    expect(r?.personal).toBe(VARIATIONS);
  });
  test('quem não supera a tabela usa a tabela', () => {
    for (const run of results.flatMap((r) => r.runs)) {
      expect(run.comparisons.length).toBeGreaterThan(20);
      expect(run.method).toBe((run.error ?? 0) >= (run.ageError ?? 0) ? 'age' : 'personal');
    }
  });
  test('a faixa cobre a maioria dos sonos', () => {
    for (const r of results) expect(r.coverage).toBeGreaterThan(0.7);
  });
  test('não usa o futuro: apagar o que veio depois não muda as estimativas', () => {
    const sleeps = simulate(babies['cansa antes'] as Baby);
    const all = evaluate(historyOf(toBlocks(sleeps, SP), b), b, AUTOMATIC, SP).comparisons;
    const cut = evaluate(historyOf(toBlocks(sleeps.slice(0, 40), SP), b), b, AUTOMATIC, SP);
    expect(cut.comparisons.length).toBeGreaterThan(10);
    expect(all.slice(0, cut.comparisons.length)).toEqual(cut.comparisons);
  });
});

describe('estados', () => {
  test('sem idade coberta, sem sono e lacuna', () => {
    expect(baseFor(born(800), AUTOMATIC, TODAY)).toBeNull();
    expect(baseFor(born(-1), AUTOMATIC, TODAY)).toBeNull();
    expect(run([], '10:00').kind).toBe('no-sleep');
    expect(run([night('20:00', '07:00')], '18:00').kind).toBe('stale');
  });
  test('menos de 8 semanas: só a faixa da idade, sem horário central', () => {
    const r = run([night('20:00', '07:00')], '07:10', { days: 55 });
    expect(r).toEqual({
      kind: 'range',
      wokeAt: at(`${TODAY}T07:00`),
      low: at(`${TODAY}T08:00`),
      high: at(`${TODAY}T09:00`),
      late: false,
    });
    expect(run([night('20:00', '07:00')], '07:10', { days: 56 }).kind).toBe('estimate');
  });
  test('prematuro usa a idade corrigida, e antes da data prevista não estima', () => {
    expect(baseFor(born(90, addDays(TODAY, -30)), AUTOMATIC, TODAY)?.young).toBe(true);
    expect(baseFor(born(30, addDays(TODAY, 30)), AUTOMATIC, TODAY)).toBeNull();
  });
  test('um único sono já permite estimar, com confiança baixa', () => {
    const r = estimate([night('20:00', '07:00')], '07:30');
    expect(r).toMatchObject({ next: 'nap', confidence: 'low', late: false });
    expect(r.low).toBeLessThan(r.at);
    expect(r.high).toBeGreaterThan(r.at);
  });
  test('passou da faixa: marca atraso', () => {
    expect(estimate([night('20:00', '07:00')], '12:00').late).toBe(true);
  });
  test('despertar de madrugada continua sendo noite', () => {
    expect(run([night('20:00', '03:00')], '03:10').kind).toBe('night');
  });
  test('dormindo: soneca mostra o tempo acordado depois; noite não estima', () => {
    const sleeps = [night('20:00', '07:00')];
    expect(run(sleeps, '09:30', { timer: timer('09:00', 'nap') }).kind).toBe('asleep');
    expect(run(sleeps, '21:30', { timer: timer('21:00', 'night') }).kind).toBe('night');
  });
});

describe('cálculo', () => {
  const history = simulate(babies['cansa antes'] as Baby);
  test('é determinístico e não depende da ordem', () => {
    expect(estimate([...history].reverse(), '08:00')).toEqual(estimate(history, '08:00'));
  });
  test('aprende com a criança sem sair do limite da idade', () => {
    const { window, wokeAt, at: time, confidence } = estimate(history, '08:00');
    expect((time - wokeAt) / MINUTE).toBeGreaterThan(115);
    expect((time - wokeAt) / MINUTE).toBeLessThan(155);
    expect(window.weight).toBeGreaterThan(0.8);
    expect(confidence).not.toBe('low');
    const extreme = simulate({ seed: 9, awake: () => 60, noise: 5, napLength: 40 });
    const b = base(180);
    const h = historyOf(toBlocks(extreme, SP), b);
    const r = forecast({
      history: h,
      timer: null,
      base: b,
      settings: null,
      method: 'personal',
      timeZone: SP,
      now: at(`${TODAY}T07:30`),
    });
    expect(r.kind === 'estimate' && r.window.center).toBeGreaterThanOrEqual(b.min * 0.85);
  });
  test('soneca curta encurta a próxima janela em até 10%', () => {
    const start = [...history, nap('09:15', '09:25')];
    const long = [...history, nap('08:25', '09:25')];
    const short = estimate(start, '09:30');
    expect(short.shortNapCut).toBeGreaterThan(0.05);
    expect(short.shortNapCut).toBeLessThanOrEqual(0.1);
    expect(short.at).toBeLessThan(estimate(long, '09:30').at);
  });
  test('edição de um registro antigo muda a estimativa seguinte', () => {
    const edited = history.map((s, i) => (i % 2 ? { ...s, startAt: s.startAt - 40 * MINUTE } : s));
    expect(estimate(edited, '08:00').window.center).not.toBe(
      estimate(history, '08:00').window.center,
    );
  });
  test('o fim do dia vira noite, e o plano chega à hora de dormir', () => {
    const late = estimate([...history, nap('15:40', '16:50')], '17:00');
    expect(late.next).toBe('night');
    const morning = estimate(history, '08:00');
    expect(morning.plan.sleeps[0]?.startAt).toBe(morning.at);
    expect(morning.plan.sleeps.at(-1)?.kind).toBe('night');
    expect(morning.plan.bedtime).toBeGreaterThan(at(`${TODAY}T18:00`));
    expect(morning.plan.bedtime).toBeLessThan(at(`${TODAY}T21:30`));
  });
  test('escolhas da família prevalecem', () => {
    const with_ = (s: Partial<SleepSettings>) =>
      estimate(history, '08:00', { settings: { ...AUTOMATIC, ...s } });
    const manual = with_({ awake: { min: 90, max: 110 } });
    expect(manual).toMatchObject({ method: 'manual', window: { center: 100 * MINUTE } });
    expect(with_({ naps: 2 }).plan.naps).toBe(2);
    expect(with_({ naps: 2 }).alternatives).toEqual([]);
    expect(with_({ adjust: 15 }).window.center - with_({}).window.center).toBe(15 * MINUTE);
  });
  test('sono não registrado não vira janela gigante', () => {
    const gaps = history.filter((_, i) => i % 5 !== 2);
    expect(estimate(gaps, '08:00').window.center).toBeLessThan(170 * MINUTE);
  });
});

test('meio da faixa cresce com a idade e fica dentro dela', () => {
  let previous = 0;
  for (let months = 0; months < 24; months += 0.25) {
    const value = typicalAwake(months) ?? 0;
    expect(value).toBeGreaterThanOrEqual(previous);
    previous = value;
  }
  expect(typicalAwake(24)).toBeNull();
});

test('ajustes: limites, horários e período da noite', () => {
  expect(sleepSettingsSchema.safeParse(AUTOMATIC).success).toBe(true);
  expect(sleepSettingsSchema.safeParse({ ...AUTOMATIC, adjust: 31 }).success).toBe(false);
  const wrong = { awake: { min: 90, max: 90 }, night: { start: 600, end: 700 } };
  expect(Object.keys(checkSettings({ ...AUTOMATIC, ...wrong }))).toHaveLength(3);
  expect(minuteOf('19:30')).toBe(1170);
  expect(minuteOf('25:00')).toBeNull();
  const late = { start: 21 * 60, end: 8 * 60 };
  expect(suggestKind(at('2026-05-01T20:00'), SP, late)).toBe('nap');
  expect(suggestKind(at('2026-05-01T05:30'), SP, late)).toBe('night');
});

describe('estatísticas', () => {
  test('total é a soma dos dias; dia sem registro fica fora da média; hoje não entra', () => {
    const stats = sleepStats(
      [
        night('20:00', '06:00', '2026-06-18'),
        nap('09:00', '10:00', '2026-06-18'),
        nap('09:00', '11:00', TODAY),
      ],
      TODAY,
      SP,
    );
    expect(stats.days).toHaveLength(7);
    expect(stats.recordedDays).toBe(2);
    expect(stats.total).toBe(11 * HOUR);
    expect(stats.total).toBe(stats.days.reduce((s, d) => s + (d.asleep ?? 0), 0));
    expect(stats.asleepPerDay).toBe(5.5 * HOUR);
    expect(stats).toMatchObject({ nights: 1, asleepPerNight: 10 * HOUR, wakingsPerNight: 0 });
  });
  test('noite em pedaços é uma noite só, com um despertar', () => {
    const stats = sleepStats(
      [
        night('21:00', '02:00', '2026-06-18'),
        span(at('2026-06-18T02:30'), at('2026-06-18T06:00'), 'night'),
      ],
      TODAY,
      SP,
    );
    expect(stats).toMatchObject({ nights: 1, wakingsPerNight: 1, longestStretch: 5 * HOUR });
  });
  test('sem registros, nada vira zero', () => {
    expect(sleepStats([], TODAY, SP)).toMatchObject({ asleepPerDay: null, longestStretch: null });
  });
});
