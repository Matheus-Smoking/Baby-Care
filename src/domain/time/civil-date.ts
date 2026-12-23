/** Data de calendário "AAAA-MM-DD", sem hora nem fuso. Nascimento é data, nunca instante. */
export type CivilDate = string;

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function parts(date: CivilDate): [number, number, number] {
  const match = PATTERN.exec(date);
  if (!match) throw new RangeError(`Data inválida: ${date}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

const epochDay = (date: CivilDate) => {
  const [y, m, d] = parts(date);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

const fromEpochDay = (day: number): CivilDate => new Date(day * DAY_MS).toISOString().slice(0, 10);

export function isCivilDate(value: string): boolean {
  if (!PATTERN.test(value)) return false;
  const day = epochDay(value);
  return Number.isFinite(day) && fromEpochDay(day) === value;
}

/** Positivo quando `to` vem depois de `from`. */
export const daysBetween = (from: CivilDate, to: CivilDate) => epochDay(to) - epochDay(from);

/** Se o mês de destino for mais curto, usa o último dia dele. */
export function addMonths(date: CivilDate, months: number): CivilDate {
  const [y, m, d] = parts(date);
  const lastDay = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return fromEpochDay(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)) / DAY_MS);
}

export function civilDateAt(now: number, timeZone: string): CivilDate {
  const fields = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map(({ type, value }) => [type, value]),
  );
  return `${fields.year}-${fields.month}-${fields.day}`;
}

export const addDays = (date: CivilDate, days: number): CivilDate =>
  fromEpochDay(epochDay(date) + days);
