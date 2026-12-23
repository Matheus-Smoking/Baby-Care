import { addMonths, daysBetween, type CivilDate } from '../time/civil-date';

export interface Age {
  /** Meses completos. */
  months: number;
  /** Dias além dos meses completos. */
  days: number;
  totalDays: number;
}

export function ageOn(birthDate: CivilDate, today: CivilDate): Age {
  const totalDays = daysBetween(birthDate, today);
  if (totalDays < 0) throw new RangeError('A data de hoje é anterior ao nascimento');
  let months = Math.floor(totalDays / 31);
  while (daysBetween(addMonths(birthDate, months + 1), today) >= 0) months += 1;
  return { months, days: daysBetween(addMonths(birthDate, months), today), totalDays };
}

/** Prematuro: antes de 37 semanas, ou seja, mais de 21 dias antes da data prevista (40 semanas). */
const PRETERM_DAYS = 21;
const CORRECTED_UNTIL_MONTHS = 24;

export type CorrectedAge =
  { kind: 'not-applicable' } | { kind: 'before-due-date' } | { kind: 'corrected'; age: Age };

/** Idade contada a partir da data prevista do parto, usada até os 24 meses. */
export function correctedAgeOn(
  { birthDate, dueDate }: { birthDate: CivilDate; dueDate: CivilDate | null },
  today: CivilDate,
): CorrectedAge {
  if (
    dueDate === null ||
    daysBetween(birthDate, dueDate) <= PRETERM_DAYS ||
    ageOn(birthDate, today).months >= CORRECTED_UNTIL_MONTHS
  ) {
    return { kind: 'not-applicable' };
  }
  if (daysBetween(dueDate, today) < 0) return { kind: 'before-due-date' };
  return { kind: 'corrected', age: ageOn(dueDate, today) };
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const join = (...items: (string | false)[]) => items.filter(Boolean).join(' e ');

/** Dias, depois semanas (até 12), depois meses e anos: como se fala da idade de um bebê. */
export function formatAge({ months, days, totalDays }: Age): string {
  if (totalDays === 0) return 'nasceu hoje';
  if (totalDays < 14) return count(totalDays, 'dia', 'dias');
  if (totalDays < 84) {
    const rest = totalDays % 7;
    return join(
      count(Math.floor(totalDays / 7), 'semana', 'semanas'),
      rest > 0 && count(rest, 'dia', 'dias'),
    );
  }
  if (months < 24) {
    return join(count(months, 'mês', 'meses'), days > 0 && count(days, 'dia', 'dias'));
  }
  const rest = months % 12;
  return join(
    count(Math.floor(months / 12), 'ano', 'anos'),
    rest > 0 && count(rest, 'mês', 'meses'),
  );
}
