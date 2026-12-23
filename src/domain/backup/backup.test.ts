import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import type { BabyEvent } from '../events/event';
import { memberName } from '../family/family';
import { INVITE_LIFETIME, isExpired, normalizeEmail } from '../family/invite';
import { parseBackup, planRestore, toBackupFile, type ExportSource } from './backup';
import { toCsv } from './csv';

const NOW = Date.UTC(2026, 5, 10, 15);
const TZ = 'America/Sao_Paulo';
const id = (n: number) => String(n).padStart(20, 'x');
const details = { name: 'Bebê', birthDate: '2026-05-01', dueDate: null, sexForCurves: null };
const SETTINGS = { awake: null, adjust: 15, naps: 3, night: null };
const PHOTO = 'data:image/jpeg;base64,AAAA';

const ROLLED = { id: 'rola', title: null, achievedOn: '2026-06-01', note: null, photo: true };

const bottle = (n: number, extra: Partial<BabyEvent<'bottle'>> = {}): BabyEvent => ({
  id: id(n),
  type: 'bottle',
  startAt: NOW - n * 60_000,
  endAt: null,
  note: null,
  createdBy: 'uid-secreto',
  createdAt: NOW - n * 60_000,
  data: { amountMl: 90, milk: 'formula' },
  ...extra,
});
const sleep: BabyEvent = {
  ...bottle(50),
  type: 'sleep',
  startAt: NOW - 7_200_000,
  endAt: NOW - 3_600_000,
  data: {
    kind: 'nap',
    kindSource: 'auto',
    wakings: { w: { startAt: NOW - 6_000_000, endAt: NOW - 5_400_000 } },
  },
};
const EXTRAS = {
  sleepSettings: SETTINGS,
  careSettings: { hidden: ['potty' as const], activities: ['Natação'] },
  routine: { wake: 420, bed: 1170, naps: [{ start: 600, minutes: 60 }] },
  sleepPlan: { goal: 'settle' as const, startedOn: '2026-06-01', done: ['safe'] },
};
const source = (events: BabyEvent[], extra: Partial<ExportSource> = {}): ExportSource => ({
  timeZone: TZ,
  children: [
    {
      id: id(900),
      details,
      ...EXTRAS,
      photo: PHOTO,
      events,
      milestones: [ROLLED],
      photos: { 'm-rola': PHOTO },
    },
  ],
  authorOf: () => 'Ana',
  ...extra,
});
const parsed = (text: string) => {
  const result = parseBackup(text, NOW);
  if (!result.ok) throw new Error(result.reason);
  return result;
};
interface BackupFile {
  format: number;
  children: [
    {
      id: string;
      photo: string;
      events: [Record<string, unknown>];
      milestones?: Record<string, unknown>[];
      photos?: Record<string, unknown>;
    },
  ];
}
/** Altera o arquivo como faria alguém com um editor de texto. */
const tampered = (change: (file: BackupFile, child: BackupFile['children'][0]) => void) => {
  const file = JSON.parse(toBackupFile(source([bottle(1)]), NOW)) as BackupFile;
  change(file, file.children[0]);
  return parseBackup(JSON.stringify(file), NOW);
};

describe('backup', () => {
  test('ida e volta preserva criança, foto e registros', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 1, max: 40 })),
        fc.option(fc.string({ minLength: 1, maxLength: 100 })),
        (numbers, note) => {
          const events = [sleep, ...numbers.map((n) => bottle(n, { note }))];
          const { backup, invalid } = parsed(toBackupFile(source(events), NOW));
          expect(invalid).toBe(0);
          expect(backup.children).toEqual([
            {
              id: id(900),
              details,
              ...EXTRAS,
              photo: PHOTO,
              events: events.map((event) => {
                const { createdBy, ...rest } = event;
                expect(createdBy).toBe('uid-secreto');
                return rest;
              }),
              milestones: [ROLLED],
              photos: { 'm-rola': PHOTO },
            },
          ]);
        },
      ),
    );
  });
  test('o identificador da conta não sai no arquivo, só o nome', () => {
    const text = toBackupFile(source([bottle(1)]), NOW);
    expect(text).not.toContain('uid-secreto');
    expect(text).toContain('"author": "Ana"');
  });

  test.each(['', 'texto', '{}', '[]', '{"app":"outro","format":1}'])('recusa %j', (text) =>
    expect(parseBackup(text, NOW)).toEqual({ ok: false, reason: 'unreadable' }),
  );
  test('recusa versão mais nova e identificador que viraria outro caminho', () => {
    expect(tampered((file) => (file.format = 2))).toEqual({
      ok: false,
      reason: 'newer',
    });
    expect(tampered((_, child) => (child.id = '../../outra')).ok).toBe(false);
  });
  test.each([
    { amount: 9000 },
    { startAt: NOW + 3_600_000 },
    { id: 'a/b' },
    { type: 'veneno' },
    { startAt: 'ontem' },
  ])('ignora e conta registro inválido: %j', (change) => {
    const result = tampered((_, { events: [event] }) => {
      if ('amount' in change) event.data = { amountMl: change.amount, milk: 'formula' };
      else Object.assign(event, change);
    });
    expect(result).toMatchObject({ ok: true, invalid: 1, backup: { children: [{ events: [] }] } });
  });
  test('foto que não é JPEG é descartada', () => {
    const result = tampered((_, child) => (child.photo = 'data:image/svg+xml;base64,AAAA'));
    expect(result).toMatchObject({ backup: { children: [{ photo: null }] } });
  });

  test('arquivo de versão anterior, sem conquistas nem fotos, continua valendo', () => {
    const result = tampered((_, child) => {
      delete child.milestones;
      delete child.photos;
    });
    expect(result).toMatchObject({
      ok: true,
      invalid: 0,
      backup: { children: [{ milestones: [], photos: {} }] },
    });
  });
  test('conquista inválida é contada; foto com nome ou conteúdo estranho é descartada', () => {
    const result = tampered((_, child) => {
      child.milestones = [
        { ...ROLLED, id: '../x' },
        { ...ROLLED, achievedOn: '2099-01-01' },
        ROLLED,
      ];
      child.photos = { avatar: PHOTO, 'e-../x': PHOTO, 'e-a': 'data:text/html,x', 'e-b': PHOTO };
    });
    expect(result).toMatchObject({
      invalid: 2,
      backup: { children: [{ milestones: [ROLLED], photos: { 'e-b': PHOTO } }] },
    });
  });
  test('restaurar conquistas também não duplica', () => {
    const { backup } = parsed(toBackupFile(source([]), NOW));
    expect(planRestore(backup, new Map())[0]?.missingMilestones).toHaveLength(1);
    const existing = new Map([[id(900), new Set(['m-rola'])]]);
    expect(planRestore(backup, existing)[0]?.missingMilestones).toEqual([]);
  });

  test('restaurar só acrescenta o que falta; repetir não acrescenta nada', () => {
    const { backup } = parsed(toBackupFile(source([bottle(1), bottle(2)]), NOW));
    const [first] = planRestore(backup, new Map());
    expect(first).toMatchObject({ isNew: true });
    expect(first?.missing).toHaveLength(2);
    const [partial] = planRestore(backup, new Map([[id(900), new Set([id(1)])]]));
    expect(partial).toMatchObject({ isNew: false });
    expect(partial?.missing.map((e) => e.id)).toEqual([id(2)]);
    const [again] = planRestore(backup, new Map([[id(900), new Set([id(1), id(2)])]]));
    expect(again).toMatchObject({ isNew: false, missing: [] });
  });
});

describe('planilha', () => {
  const lines = (events: BabyEvent[], extra: Partial<ExportSource> = {}) =>
    toCsv(source(events, extra)).split('\r\n');

  test('tem cabeçalho e valores separados por coluna, no fuso da família', () => {
    const [header, row] = lines([sleep]);
    expect(header?.startsWith('\uFEFFCriança;Registro;Início')).toBe(true);
    expect(row).toBe('Bebê;Soneca;2026-06-10 10:00;2026-06-10 11:00;50;;;;;;;;;;;;;Ana');
  });
  test('medidas, temperatura, remédio e refeição têm unidade e detalhes', () => {
    const { data: _data, type: _type, ...others } = bottle(1);
    const rest = { ...others, endAt: null };
    const rows = lines([
      { ...rest, type: 'measurement', data: { weightG: 7450, heightMm: 655, headMm: null } },
      { ...rest, type: 'temperature', data: { tenths: 375, site: 'axillary' } },
      { ...rest, type: 'medicine', data: { name: '=A', dose: 2.5, unit: 'ml', nextAt: NOW } },
      {
        ...rest,
        type: 'solids',
        data: {
          foods: [{ name: 'Banana', acceptance: 'liked' }],
          symptoms: ['rash'],
          photo: false,
        },
      },
    ]);
    expect(rows[1]).toContain(';7,45;65,5;;');
    expect(rows[2]).toContain(';37,5;Axila;');
    expect(rows[3]).toContain(`;'=A;`);
    expect(rows[3]).toContain('2,5 ml, próximo: 2026-06-10 12:00');
    expect(rows[4]).toContain('Banana (Gostou), Sintoma: Manchas');
  });
  test.each(['=1+1', '+55', '-1', '@SUM(A1)', '\t=1', ' =1'])('texto %j não vira fórmula', (note) =>
    expect(lines([bottle(1, { note })])[1]).toContain(`;'${note};Ana`),
  );
  test('nome de pessoa e de criança também são neutralizados', () => {
    const [, row] = lines([bottle(1)], { authorOf: () => '=HYPERLINK("x")' });
    expect(row).toContain(`"'=HYPERLINK(""x"")"`);
  });
  test('aspas, separador e quebra de linha ficam dentro da célula', () =>
    expect(lines([bottle(1, { note: 'a;"b"' })])[1]).toContain('"a;""b"""'));
});

describe('família e convite', () => {
  test('nome de quem está, de quem não informou e de quem saiu', () => {
    const family = { members: { a: 'owner', b: 'viewer' }, names: { a: 'Ana' } } as const;
    expect(memberName(family, 'a')).toBe('Ana');
    expect(memberName(family, 'b')).toBe('Só acompanha');
    expect(memberName(family, 'c')).toBe('Quem saiu da família');
  });
  test('convite vence em 72 horas exatas', () => {
    expect(isExpired({ createdAt: NOW }, NOW + INVITE_LIFETIME - 1)).toBe(false);
    expect(isExpired({ createdAt: NOW }, NOW + INVITE_LIFETIME)).toBe(true);
  });
  test('e-mail é comparado em minúsculas', () => {
    expect(normalizeEmail(' Ana@Example.com ')).toBe('ana@example.com');
    for (const bad of ['', 'ana', 'ana@', 'a b@example.com', 'ana@example'])
      expect(normalizeEmail(bad)).toBeNull();
  });
});
