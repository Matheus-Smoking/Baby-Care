import { isCivilDate, type CivilDate } from './civil-date';

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** Trecho de tempo em milissegundos, com fim exclusivo. */
export interface Interval {
  startAt: number;
  endAt: number;
}

export const overlap = (a: Interval, b: Interval) =>
  Math.max(0, Math.min(a.endAt, b.endAt) - Math.max(a.startAt, b.startAt));

// Criar um formatador é caro; a linha do tempo usa o mesmo dezenas de vezes.
const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(timeZone: string) {
  let found = formatters.get(timeZone);
  if (!found) {
    found = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
    formatters.set(timeZone, found);
  }
  return found;
}

/** Relógio de parede "AAAA-MM-DDTHH:mm", o formato do campo de data e hora. */
export function toLocal(at: number, timeZone: string): string {
  const f = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(at)
      .map(({ type, value }) => [type, value]),
  );
  return `${f.year}-${f.month}-${f.day}T${f.hour}:${f.minute}`;
}

const LOCAL = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/;
const asUtc = (local: string) => Date.parse(`${local}:00Z`);

/**
 * Instante de um relógio de parede. Hora repetida (fim do horário de verão): a primeira.
 * Hora inexistente (início dele): avança o salto. Texto inválido: `null`.
 */
export function fromLocal(local: string, timeZone: string): number | null {
  const match = LOCAL.exec(local);
  if (!match?.[1] || !isCivilDate(match[1])) return null;
  const guess = asUtc(local);
  const offsetNear = (at: number) =>
    asUtc(toLocal(at, timeZone)) - Math.floor(at / MINUTE) * MINUTE;
  const before = guess - offsetNear(guess - DAY);
  const after = guess - offsetNear(guess + DAY);
  if (toLocal(before, timeZone) === local) return before;
  return toLocal(after, timeZone) === local ? after : before;
}

/** O campo só tem minutos: se não foi mexido, preserva os segundos do original. */
export const resolveLocal = (local: string, original: number | null, timeZone: string) =>
  original !== null && toLocal(original, timeZone) === local
    ? original
    : fromLocal(local, timeZone);

export function startOfDay(date: CivilDate, timeZone: string): number {
  const at = fromLocal(`${date}T00:00`, timeZone);
  if (at === null) throw new RangeError(`Data inválida: ${date}`);
  return at;
}

export const formatTime = (at: number, timeZone: string) => toLocal(at, timeZone).slice(11);

export function minuteOfDay(at: number, timeZone: string) {
  const [hour, minute] = formatTime(at, timeZone).split(':').map(Number);
  return (hour ?? 0) * 60 + (minute ?? 0);
}

/** "45 min", "2 h", "1 h 20 min". */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / MINUTE));
  if (total < 1) return 'menos de 1 min';
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours > 0 && `${hours} h`, minutes > 0 && `${minutes} min`].filter(Boolean).join(' ');
}
