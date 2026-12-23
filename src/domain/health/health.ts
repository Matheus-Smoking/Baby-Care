import type { BabyEvent } from '../events/event';
import { sameNameKey } from '../events/names';
import { ageOn } from '../family/age';
import { daysBetween, type CivilDate } from '../time/civil-date';
import { DAY, HOUR } from '../time/clock';

export const FEVER_SOURCE = {
  name: 'Sociedade Brasileira de Pediatria',
  url: 'https://www.sbp.com.br/pediatria-para-familias/cuidados-com-a-saude/febre-cuidado-com-a-febrefobia/',
};

/**
 * Menores de 3 meses acima de 38 °C ou abaixo de 35,5 °C: a SBP lista como situação de alerta.
 * Só essa regra: a definição de febre varia entre documentos, e o aplicativo não a interpreta.
 */
export const needsAttention = (tenths: number, birthDate: CivilDate, date: CivilDate) =>
  daysBetween(birthDate, date) >= 0 &&
  ageOn(birthDate, date).months < 3 &&
  (tenths > 380 || tenths < 355);

type Medicine = BabyEvent<'medicine'>;

/** Última dose do mesmo remédio até `at`, mesmo com o nome escrito de outro jeito. */
export function lastDose(
  name: string,
  medicines: readonly Medicine[],
  at: number,
  ownId?: string,
): Medicine | null {
  const key = sameNameKey(name);
  if (!key) return null;
  return medicines
    .filter((m) => m.id !== ownId && m.startAt <= at && sameNameKey(m.data.name) === key)
    .reduce<Medicine | null>((a, b) => (!a || b.startAt > a.startAt ? b : a), null);
}

export type RepeatWarning = 'before-next' | 'same-day' | null;

/** Pede confirmação, sem dizer se a dose está certa: isso é de quem receitou. */
export function repeatWarning(last: Medicine | null, at: number): RepeatWarning {
  if (!last) return null;
  if (last.data.nextAt !== null && at < last.data.nextAt) return 'before-next';
  return at - last.startAt < DAY ? 'same-day' : null;
}

export interface CloseDoses {
  name: string;
  first: Medicine;
  second: Medicine;
}

/**
 * Doses do mesmo remédio registradas antes do próximo horário informado, ou a menos de uma hora
 * uma da outra. Duas pessoas podem ter dado o mesmo remédio, ou anotado a mesma dose.
 */
export function closeDoses(medicines: readonly Medicine[], since: number): CloseDoses[] {
  const previous = new Map<string, Medicine>();
  const found: CloseDoses[] = [];
  for (const second of [...medicines].sort((a, b) => a.startAt - b.startAt)) {
    const key = sameNameKey(second.data.name);
    const first = previous.get(key);
    previous.set(key, second);
    if (!first || second.startAt < since) continue;
    const early = first.data.nextAt !== null && second.startAt < first.data.nextAt;
    if (early || second.startAt - first.startAt < HOUR)
      found.push({ name: second.data.name, first, second });
  }
  return found;
}

/** Próximos horários informados, só da dose mais recente de cada remédio. */
export function upcomingDoses(medicines: readonly Medicine[], now: number): Medicine[] {
  const latest = new Map<string, Medicine>();
  for (const medicine of [...medicines].sort((a, b) => a.startAt - b.startAt))
    latest.set(sameNameKey(medicine.data.name), medicine);
  return [...latest.values()]
    .filter(({ data }) => data.nextAt !== null && data.nextAt > now - DAY / 2)
    .sort((a, b) => (a.data.nextAt ?? 0) - (b.data.nextAt ?? 0));
}
