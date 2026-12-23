import { describe, expect, test } from 'vitest';
import { fromLocal, HOUR, MINUTE } from '../time/clock';
import {
  dueReminders,
  isQuiet,
  NO_REMINDERS,
  remindersOf,
  reminderPrefsSchema,
  toCalendar,
  type ReminderPrefs,
} from './reminders';

const NOW = 1_780_000_000_000;
const ALL: ReminderPrefs = { sleep: true, feeding: true, medicine: true, lead: 10, quiet: null };
const none = { sleepAt: null, sleepAfter: null, feedAt: null, feedAfter: null, medicines: [] };
const due = (
  list: ReturnType<typeof remindersOf>,
  now = NOW,
  sent: string[] = [],
  prefs = ALL,
  minute = 600,
) => dueReminders(list, now, minute, prefs, new Set(sent)).map(({ key }) => key);

describe('lembretes', () => {
  test('desligados por padrão', () => {
    expect(reminderPrefsSchema.safeParse(NO_REMINDERS).success).toBe(true);
    expect(remindersOf(NO_REMINDERS, { ...none, sleepAt: NOW, feedAt: NOW })).toEqual([]);
  });
  test('avisa com antecedência, uma vez só', () => {
    const list = remindersOf(ALL, { ...none, sleepAt: NOW + 10 * MINUTE, sleepAfter: 5 });
    expect(due(list, NOW - MINUTE)).toEqual([]);
    expect(due(list)).toEqual(['sleep:5']);
    expect(due(list, NOW, ['sleep:5'])).toEqual([]);
    expect(due(list, NOW + HOUR)).toEqual([]);
  });
  test('previsão recalculada não repete o aviso; um novo sono gera outro', () => {
    const at = (sleepAt: number, sleepAfter: number) =>
      remindersOf(ALL, { ...none, sleepAt, sleepAfter });
    expect(due(at(NOW + 5 * MINUTE, 5), NOW, ['sleep:5'])).toEqual([]);
    expect(due(at(NOW + 5 * MINUTE, 6), NOW, ['sleep:5'])).toEqual(['sleep:6']);
  });
  test('remédio avisa na hora informada e não mostra o nome', () => {
    const list = remindersOf(ALL, {
      ...none,
      medicines: [{ id: 'a', name: 'Segredo', nextAt: NOW }],
    });
    expect(due(list)).toEqual([`medicine:a:${NOW}`]);
    expect(JSON.stringify(list)).not.toContain('Segredo');
  });
  test('silêncio atravessa a meia-noite', () => {
    const quiet = { start: 22 * 60, end: 6 * 60 };
    expect([22 * 60, 0, 359].every((minute) => isQuiet(minute, quiet))).toBe(true);
    expect([360, 720, 1319].some((minute) => isQuiet(minute, quiet))).toBe(false);
    expect(isQuiet(600, { start: 600, end: 600 })).toBe(false);
    expect(isQuiet(800, { start: 780, end: 840 })).toBe(true);
    const list = remindersOf(ALL, { ...none, feedAt: NOW + 10 * MINUTE });
    expect(due(list, NOW, [], { ...ALL, quiet }, 60)).toEqual([]);
  });
  test('arquivo de calendário diário, no próximo horário', () => {
    const now = fromLocal('2026-06-10T20:00', 'America/Sao_Paulo') ?? 0;
    const file = toCalendar(
      { title: 'Vitamina; manhã', minute: 480 },
      now,
      'America/Sao_Paulo',
      'u1',
    );
    expect(file).toContain('DTSTART:20260611T080000\r\n');
    expect(file).toContain('DTSTAMP:20260610T230000Z\r\n');
    expect(file).toContain('SUMMARY:Vitamina\\; manhã\r\n');
    expect(file).toContain('RRULE:FREQ=DAILY\r\n');
    const later = toCalendar({ title: 'x', minute: 21 * 60 }, now, 'America/Sao_Paulo', 'u1');
    expect(later).toContain('DTSTART:20260610T210000\r\n');
  });
});
