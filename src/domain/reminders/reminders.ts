import { z } from 'zod';
import { DAY, MINUTE, toLocal } from '../time/clock';

export const LEAD_OPTIONS = [5, 10, 15, 30] as const;
const minuteOfDay = z.number().int().min(0).max(1439);
export const reminderPrefsSchema = z.object({
  sleep: z.boolean(),
  feeding: z.boolean(),
  medicine: z.boolean(),
  /** Antecedência, em minutos. O remédio avisa na hora informada. */
  lead: z.union(LEAD_OPTIONS.map((value) => z.literal(value))),
  /** Silêncio: minutos do relógio. Pode cruzar a meia-noite. */
  quiet: z.object({ start: minuteOfDay, end: minuteOfDay }).nullable(),
});
export type ReminderPrefs = z.infer<typeof reminderPrefsSchema>;
export const NO_REMINDERS: ReminderPrefs = {
  sleep: false,
  feeding: false,
  medicine: false,
  lead: 10,
  quiet: { start: 22 * 60, end: 6 * 60 },
};
export const anyReminder = ({ sleep, feeding, medicine }: ReminderPrefs) =>
  sleep || feeding || medicine;

export const isQuiet = (minute: number, quiet: ReminderPrefs['quiet']) =>
  quiet !== null &&
  quiet.start !== quiet.end &&
  (quiet.start < quiet.end
    ? minute >= quiet.start && minute < quiet.end
    : minute >= quiet.start || minute < quiet.end);

export interface Reminder {
  /** Igual em todas as abas: serve para não avisar duas vezes. */
  key: string;
  at: number;
  title: string;
}
export interface ReminderSources {
  /** Próximo sono previsto; `null` com sono em andamento ou sem estimativa. */
  sleepAt: number | null;
  /** Início do último sono ou alimentação: muda quando a previsão é outra. */
  sleepAfter: number | null;
  feedAt: number | null;
  feedAfter: number | null;
  medicines: readonly { id: string; name: string; nextAt: number }[];
}

export function remindersOf(prefs: ReminderPrefs, sources: ReminderSources): Reminder[] {
  const lead = prefs.lead * MINUTE;
  const list: Reminder[] = [];
  // A chave usa o registro anterior, e não o horário: a previsão pode mudar alguns minutos
  // sem que isso vire um segundo aviso.
  if (prefs.sleep && sources.sleepAt !== null)
    list.push({
      key: `sleep:${sources.sleepAfter ?? 0}`,
      at: sources.sleepAt - lead,
      title: 'O próximo sono está chegando',
    });
  if (prefs.feeding && sources.feedAt !== null)
    list.push({
      key: `feeding:${sources.feedAfter ?? 0}`,
      at: sources.feedAt - lead,
      title: 'A próxima alimentação está chegando',
    });
  if (prefs.medicine)
    for (const { id, nextAt } of sources.medicines)
      // Sem o nome do remédio: o aviso aparece na tela bloqueada.
      list.push({ key: `medicine:${id}:${nextAt}`, at: nextAt, title: 'Horário de um remédio' });
  return list;
}

/** Atraso máximo: depois disso o aviso já não ajuda. */
export const REMINDER_WINDOW = 15 * MINUTE;
export const dueReminders = (
  reminders: readonly Reminder[],
  now: number,
  minute: number,
  prefs: ReminderPrefs,
  sent: ReadonlySet<string>,
) =>
  isQuiet(minute, prefs.quiet)
    ? []
    : reminders.filter(({ key, at }) => at <= now && now - at < REMINDER_WINDOW && !sent.has(key));

const escape = (text: string) => text.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const compact = (local: string) => `${local.replace(/[-:]/g, '')}00`;

/** Lembrete diário para o calendário do aparelho, que avisa mesmo com o aplicativo fechado. */
export function toCalendar(
  { title, minute }: { title: string; minute: number },
  now: number,
  timeZone: string,
  uid: string,
): string {
  const clock = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
  const today = toLocal(now, timeZone);
  const date = (clock > today.slice(11) ? today : toLocal(now + DAY, timeZone)).slice(0, 10);
  const stamp = `${new Date(now).toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  // Hora "flutuante", sem fuso: toca neste horário onde o aparelho estiver.
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Baby Care//PT-BR',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${compact(`${date}T${clock}`)}`,
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    `SUMMARY:${escape(title)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escape(title)}`,
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}
