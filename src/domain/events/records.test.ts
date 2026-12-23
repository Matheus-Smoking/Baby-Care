import * as fc from 'fast-check';
import { describe as group, expect, test } from 'vitest';
import {
  finishNursing,
  fromRows,
  nurseOn,
  pauseNursing,
  sideTotals,
  suggestedSide,
  toRows,
} from '../feeding/nursing';
import { awakeRange } from '../sleep/awake-range';
import {
  asleepTime,
  classifySleep,
  findOverlap,
  finishSleep,
  runningSleep,
  suggestKind,
} from '../sleep/sleep';
import { DAY, formatDuration, fromLocal, HOUR, MINUTE, resolveLocal, toLocal } from '../time/clock';
import { describe } from './describe';
import {
  checkTimes,
  recordSchema,
  type BabyEvent,
  type OpenSegment,
  type SleepTimer,
} from './event';
import { awakeSince, dayInterval, dayTotals, isUnusualAmount, nextFeed } from './summary';

const SP = 'America/Sao_Paulo';
const NY = 'America/New_York';
const at = (local: string, tz = SP) => fromLocal(local, tz) ?? NaN;
const base = { note: null, createdBy: 'a', createdAt: 0 };
let id = 0;

const sleep = (from: string, to: string, wakings: [string, string][] = [], tz = SP) =>
  ({
    ...base,
    id: `s${id++}`,
    type: 'sleep',
    startAt: at(from, tz),
    endAt: at(to, tz),
    data: {
      kind: 'nap',
      kindSource: 'auto',
      wakings: Object.fromEntries(
        wakings.map(([a, b], i) => [i, { startAt: at(a, tz), endAt: at(b, tz) }]),
      ),
    },
  }) satisfies BabyEvent;
const bottle = (startAt: number, amountMl = 90) =>
  ({
    ...base,
    id: `b${id++}`,
    type: 'bottle',
    startAt,
    endAt: null,
    data: { amountMl, milk: 'formula' },
  }) satisfies BabyEvent;
const diaper = (from: string, pee: boolean, poop: boolean) =>
  ({
    ...base,
    id: `d${id++}`,
    type: 'diaper',
    startAt: at(from),
    endAt: null,
    data: { pee, poop, color: null, consistency: null },
  }) satisfies BabyEvent;
const timer = (from: string, wakings: SleepTimer['data']['wakings'] = {}): SleepTimer => ({
  eventId: 'e',
  active: true,
  startAt: at(from),
  createdBy: 'a',
  createdAt: 0,
  data: { kind: 'night', kindSource: 'auto', wakings },
});

group('relógio e fuso', () => {
  test('ida e volta preserva o minuto, em qualquer fuso', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 28_000_000, max: 32_000_000 }),
        fc.constantFrom(SP, NY, 'Europe/Lisbon', 'Asia/Kolkata', 'Australia/Lord_Howe', 'UTC'),
        (minutes, tz) => {
          const local = toLocal(minutes * MINUTE, tz);
          expect(toLocal(fromLocal(local, tz) ?? 0, tz)).toBe(local);
        },
      ),
    );
  });
  test('hora repetida usa a primeira; hora inexistente avança', () => {
    expect(fromLocal('2026-11-01T01:30', NY)).toBe(Date.UTC(2026, 10, 1, 5, 30));
    expect(toLocal(at('2026-03-08T02:30', NY), NY)).toBe('2026-03-08T03:30');
  });
  test.each(['', '2026-02-30T10:00', '2026-01-01T24:00', '2026-01-01'])('recusa "%s"', (text) =>
    expect(fromLocal(text, SP)).toBeNull(),
  );
  test('campo não mexido preserva os segundos', () => {
    const exact = at('2026-05-01T10:00') + 42_123;
    expect(resolveLocal('2026-05-01T10:00', exact, SP)).toBe(exact);
    expect(resolveLocal('2026-05-01T10:01', exact, SP)).toBe(at('2026-05-01T10:01'));
  });
  test('dia de mudança de horário tem 23 ou 25 horas', () => {
    const length = (date: string) => {
      const day = dayInterval(date, NY);
      return (day.endAt - day.startAt) / HOUR;
    };
    expect([length('2026-03-08'), length('2026-11-01'), length('2026-05-01')]).toEqual([
      23, 25, 24,
    ]);
  });
  test.each([
    [30_000, 'menos de 1 min'],
    [45 * MINUTE, '45 min'],
    [2 * HOUR, '2 h'],
    [80 * MINUTE, '1 h 20 min'],
  ])('duração %i: %s', (ms, text) => expect(formatDuration(ms)).toBe(text));
});

group('horários do registro', () => {
  const limits = { now: at('2026-05-01T12:00'), birthAt: at('2026-04-01T00:00') };
  test('aceita até 5 minutos adiante e bloqueia além disso', () => {
    expect(checkTimes({ startAt: limits.now + 5 * MINUTE }, limits)).toEqual({});
    expect(checkTimes({ startAt: limits.now + 5 * MINUTE + 1 }, limits).startAt).toMatch('futuro');
  });
  test('fim depois do início, até 48 h, e nada antes do nascimento', () => {
    const startAt = limits.now - HOUR;
    expect(checkTimes({ startAt, endAt: startAt }, limits).endAt).toMatch('depois do início');
    expect(checkTimes({ startAt, endAt: null }, limits).endAt).toMatch('Informe');
    expect(
      checkTimes({ startAt: limits.now - 49 * HOUR, endAt: limits.now }, limits).endAt,
    ).toMatch('48 horas');
    expect(checkTimes({ startAt: limits.birthAt - 1 }, limits).startAt).toMatch('nascimento');
  });
  test('documento inválido é recusado pelo esquema', () => {
    const valid = sleep('2026-05-01T09:00', '2026-05-01T10:00');
    expect(recordSchema.safeParse(valid).success).toBe(true);
    expect(recordSchema.safeParse({ ...valid, endAt: valid.startAt }).success).toBe(false);
    expect(recordSchema.safeParse({ ...valid, type: 'bottle' }).success).toBe(false);
    const { data, ...rest } = diaper('2026-05-01T09:00', false, false);
    expect(recordSchema.safeParse({ ...rest, data }).success).toBe(false);
  });
});

group('sono', () => {
  test.each([
    ['2026-05-01T09:00', '2026-05-01T10:30', 'nap'],
    ['2026-05-01T19:00', '2026-05-01T20:00', 'nap'],
    ['2026-05-01T19:30', '2026-05-02T06:00', 'night'],
    ['2026-05-02T03:00', '2026-05-02T04:00', 'night'],
    ['2026-05-02T06:30', '2026-05-02T09:30', 'nap'],
    ['2026-05-01T12:00', '2026-05-01T20:30', 'nap'],
  ])('de %s a %s é %s', (from, to, kind) =>
    expect(classifySleep({ startAt: at(from), endAt: at(to) }, SP)).toBe(kind),
  );
  test('sugestão ao iniciar segue o relógio', () => {
    expect(suggestKind(at('2026-05-01T18:59'), SP)).toBe('nap');
    expect(suggestKind(at('2026-05-01T19:00'), SP)).toBe('night');
    expect(suggestKind(at('2026-05-01T04:59'), SP)).toBe('night');
    expect(suggestKind(at('2026-05-01T05:00'), SP)).toBe('nap');
  });
  test('despertares descontam, sem contar sobreposição duas vezes', () => {
    expect(
      asleepTime(
        sleep('2026-05-01T20:00', '2026-05-02T06:00', [
          ['2026-05-02T01:00', '2026-05-02T01:30'],
          ['2026-05-02T01:15', '2026-05-02T02:00'],
        ]),
      ),
    ).toBe(9 * HOUR);
  });
  test('tempo dormido fica entre zero e o intervalo', () => {
    const minute = fc.integer({ min: 0, max: 900 });
    fc.assert(
      fc.property(fc.array(fc.tuple(minute, minute)), (pairs) => {
        const wakings = Object.fromEntries(
          pairs.map(([a, b], i) => [i, { startAt: Math.min(a, b), endAt: Math.max(a, b) }]),
        );
        const total = asleepTime({ startAt: 100, endAt: 700, data: { wakings } });
        const awake = new Set<number>();
        for (const w of Object.values(wakings))
          for (let m = Math.max(100, w.startAt); m < Math.min(700, w.endAt); m += 1) awake.add(m);
        expect(total).toBe(600 - awake.size);
      }),
    );
  });
  test('despertar aberto ao encerrar vira o fim do sono', () => {
    const t = timer('2026-05-01T20:00', {
      a: { startAt: at('2026-05-02T01:00'), endAt: at('2026-05-02T01:20') },
      b: { startAt: at('2026-05-02T05:40'), endAt: null },
    });
    const done = finishSleep(t, at('2026-05-02T06:10'), SP);
    expect(done?.endAt).toBe(at('2026-05-02T05:40'));
    expect(Object.keys(done?.data.wakings ?? {})).toEqual(['a']);
    expect(done?.data.kind).toBe('night');
  });
  test('escolha da pessoa prevalece e duração nula não vira registro', () => {
    const t = timer('2026-05-01T20:00');
    t.data = { ...t.data, kind: 'nap', kindSource: 'user' };
    expect(finishSleep(t, at('2026-05-02T06:00'), SP)?.data.kind).toBe('nap');
    expect(finishSleep(t, t.startAt, SP)).toBeNull();
    expect(finishSleep(t, t.startAt - 1000, SP)).toBeNull();
  });
  test('em andamento, o despertar aberto não conta como sono', () => {
    const t = timer('2026-05-01T20:00', { a: { startAt: at('2026-05-01T21:00'), endAt: null } });
    expect(asleepTime(runningSleep(t, at('2026-05-01T21:30')))).toBe(HOUR);
  });
  test('sobreposição ignora o próprio registro e trechos encostados', () => {
    const other = sleep('2026-05-01T09:00', '2026-05-01T10:00');
    const span = { startAt: at('2026-05-01T09:30'), endAt: at('2026-05-01T11:00') };
    expect(findOverlap(span, [other])).toBe(other);
    expect(findOverlap(span, [other], other.id)).toBeUndefined();
    expect(findOverlap({ ...span, startAt: at('2026-05-01T10:00') }, [other])).toBeUndefined();
  });
  test('faixa por idade cobre de 0 a 14 meses', () => {
    expect(awakeRange(0)?.max).toBe(HOUR);
    expect(awakeRange(1)?.min).toBe(HOUR);
    expect(awakeRange(4)?.min).toBe(75 * MINUTE);
    expect(awakeRange(14)?.max).toBe(6 * HOUR);
    expect(awakeRange(15)?.min).toBe(4 * HOUR);
    expect(awakeRange(24)).toBeNull();
  });
});

group('amamentação', () => {
  test('alternar, pausar e retomar: pausa não conta', () => {
    let s: OpenSegment[] = nurseOn([], 'left', 0);
    s = nurseOn(s, 'left', 3 * MINUTE);
    s = nurseOn(s, 'right', 10 * MINUTE);
    s = pauseNursing(s, 15 * MINUTE);
    s = nurseOn(s, 'right', 25 * MINUTE);
    const done = finishNursing(s, 30 * MINUTE);
    expect(done).toMatchObject({ startAt: 0, endAt: 30 * MINUTE });
    expect(sideTotals(done?.data.segments ?? [])).toEqual({
      left: 10 * MINUTE,
      right: 10 * MINUTE,
      total: 20 * MINUTE,
    });
    expect(suggestedSide(done?.data.segments)).toBe('left');
  });
  test('sem tempo contado não há registro nem sugestão', () => {
    expect(finishNursing(nurseOn([], 'left', 5), 5)).toBeNull();
    expect(suggestedSide(undefined)).toBeNull();
  });
  test('soma dos lados é sempre o total, com qualquer sequência de toques', () => {
    const step = fc.tuple(
      fc.constantFrom('left', 'right', 'pause'),
      fc.integer({ min: 0, max: 9e5 }),
    );
    fc.assert(
      fc.property(fc.array(step, { minLength: 1 }), (steps) => {
        let now = 0;
        let s: OpenSegment[] = [];
        for (const [action, wait] of steps) {
          s = action === 'pause' ? pauseNursing(s, now) : nurseOn(s, action, now);
          now += wait;
        }
        const { left, right, total } = sideTotals(s, now);
        expect(left + right).toBe(total);
        expect(total).toBeLessThanOrEqual(now);
        const segments = finishNursing(s, now)?.data.segments;
        if (segments?.[0])
          expect(fromRows(segments[0].startAt, toRows(segments))).toEqual(segments);
      }),
    );
  });
  test('editar um trecho desloca os seguintes e mantém a pausa', () => {
    const rows = toRows([
      { side: 'left', startAt: 0, endAt: 10 * MINUTE + 5 },
      { side: 'right', startAt: 12 * MINUTE + 5, endAt: 20 * MINUTE },
    ]);
    const edited = fromRows(
      0,
      rows.map((r, i) => (i === 0 ? { ...r, minutes: 5 } : r)),
    );
    expect(edited[0]?.endAt).toBe(5 * MINUTE);
    expect(edited[1]?.startAt).toBe(7 * MINUTE);
  });
});

group('resumo do dia', () => {
  test('noite que cruza a meia-noite é repartida, sem contar como soneca', () => {
    const night = sleep('2026-05-01T21:00', '2026-05-02T06:00');
    const events: BabyEvent[] = [{ ...night, data: { ...night.data, kind: 'night' } }];
    const now = at('2026-05-02T12:00');
    expect(dayTotals('2026-05-01', SP, events, null, now).asleep).toBe(3 * HOUR);
    expect(dayTotals('2026-05-02', SP, events, null, now)).toMatchObject({
      asleep: 6 * HOUR,
      naps: 0,
    });
  });
  test('sonos sobrepostos não somam em dobro; em andamento entra', () => {
    const events = [
      sleep('2026-05-02T09:00', '2026-05-02T10:00'),
      sleep('2026-05-02T09:30', '2026-05-02T10:30'),
    ];
    const totals = dayTotals(
      '2026-05-02',
      SP,
      events,
      timer('2026-05-02T11:00'),
      at('2026-05-02T11:15'),
    );
    expect(totals.asleep).toBe(105 * MINUTE);
    expect(totals.naps).toBe(2);
  });
  test('"ambos" é uma troca que soma nos dois', () => {
    const events = [
      diaper('2026-05-02T08:00', true, true),
      diaper('2026-05-02T09:00', true, false),
      diaper('2026-05-01T23:59', false, true),
    ];
    expect(dayTotals('2026-05-02', SP, events, null, 0)).toMatchObject({
      changes: 2,
      pee: 2,
      poop: 1,
    });
  });
  test('acordado desde o fim mais recente, não o último iniciado', () => {
    const events = [
      sleep('2026-05-02T09:00', '2026-05-02T11:00'),
      sleep('2026-05-02T09:30', '2026-05-02T10:00'),
    ];
    expect(awakeSince(events)).toBe(at('2026-05-02T11:00'));
    expect(awakeSince([])).toBeNull();
  });
});

group('próxima alimentação', () => {
  const every = (hours: number[], start = 0) => {
    let t = start;
    return [bottle(t), ...hours.map((h) => bottle((t += h * HOUR)))];
  };
  test('pede ao menos 5 intervalos', () => {
    expect(nextFeed([], 0)).toEqual({ kind: 'learning', missing: 6 });
    expect(nextFeed(every([3, 3, 3, 3]), 12 * HOUR)).toEqual({ kind: 'learning', missing: 1 });
  });
  test('usa a mediana, que ignora um intervalo fora do comum', () => {
    expect(nextFeed(every([3, 3, 9, 3, 2]), 20 * HOUR)).toMatchObject({
      kind: 'estimate',
      at: 23 * HOUR,
    });
    expect(nextFeed(every([2, 2, 2, 3, 3, 3]), 15 * HOUR)).toMatchObject({ interval: 2.5 * HOUR });
  });
  test('complemento logo após a mamada é a mesma alimentação', () => {
    const feeds = every([3, 3, 3, 3, 3]);
    expect(nextFeed([...feeds, bottle(15 * HOUR + 10 * MINUTE)], 15.5 * HOUR)).toMatchObject({
      at: 18 * HOUR,
    });
  });
  test('muito tempo sem registro não gera estimativa', () =>
    expect(nextFeed(every([3, 3, 3, 3, 3]), 2 * DAY).kind).toBe('stale'));
  test('volume incomum compara com o habitual, sem contar o próprio', () => {
    const recent = [bottle(0, 90), bottle(1, 100), bottle(2, 80)];
    expect(isUnusualAmount(150, recent)).toBe(false);
    expect(isUnusualAmount(160, recent)).toBe(true);
    expect(isUnusualAmount(300, [])).toBe(false);
    expect(isUnusualAmount(301, recent, recent[0]?.id)).toBe(true);
  });
});

test('descrição usa o tempo realmente dormido', () => {
  expect(
    describe(
      sleep('2026-05-01T20:00', '2026-05-02T06:00', [['2026-05-02T01:00', '2026-05-02T02:00']]),
      SP,
    ),
  ).toEqual({ title: 'Soneca', time: '20:00 às 06:00', detail: '9 h · 1 despertar' });
});
