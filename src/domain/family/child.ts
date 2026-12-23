import { z } from 'zod';
import type { SleepPlan } from '../guides/sleep-plan';
import type { Routine } from '../routine/routine';
import type { SleepSettings } from '../sleep/settings';
import type { CareSettings } from './care';
import { daysBetween, isCivilDate, type CivilDate } from '../time/civil-date';

export const NAME_MAX = 40;
/** Nascimento com 22 semanas fica 18 semanas antes da data prevista. */
const MAX_EARLY_DAYS = 18 * 7;
const MAX_LATE_DAYS = 21;

const civilDate = z.string().refine(isCivilDate);

export const childDetailsSchema = z.object({
  name: z.string().trim().min(1).max(NAME_MAX),
  birthDate: civilDate,
  dueDate: civilDate.nullable(),
  /** Usado somente para escolher a curva da OMS. */
  sexForCurves: z.enum(['female', 'male']).nullable(),
});

export type ChildDetails = z.infer<typeof childDetailsSchema>;
export interface Child extends ChildDetails {
  id: string;
  /** `null`: tudo automático. */
  sleepSettings: SleepSettings | null;
  /** `null`: atalhos padrão. */
  careSettings: CareSettings | null;
  /** Dia planejado pela família. Não muda a previsão. */
  routine: Routine | null;
  sleepPlan: SleepPlan | null;
  /** Exclusão começou e ainda não terminou. */
  deleting: boolean;
}

export interface ChildDraft {
  name: string;
  birthDate: string;
  dueDate: string;
  sexForCurves: 'female' | 'male' | '';
}

export type ChildErrors = Partial<Record<'name' | 'birthDate' | 'dueDate', string>>;

export function checkChild(
  draft: ChildDraft,
  today: CivilDate,
): { ok: true; details: ChildDetails } | { ok: false; errors: ChildErrors } {
  const errors: ChildErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Informe um nome ou apelido.';
  else if (name.length > NAME_MAX) errors.name = `Use no máximo ${NAME_MAX} caracteres.`;

  const birthOk = isCivilDate(draft.birthDate);
  if (!birthOk) errors.birthDate = 'Informe a data de nascimento.';
  else if (daysBetween(draft.birthDate, today) < 0)
    errors.birthDate = 'A data de nascimento não pode ser no futuro.';

  if (draft.dueDate) {
    if (!isCivilDate(draft.dueDate)) errors.dueDate = 'Informe uma data válida ou deixe vazio.';
    else if (birthOk) {
      const early = daysBetween(draft.birthDate, draft.dueDate);
      if (early > MAX_EARLY_DAYS || early < -MAX_LATE_DAYS)
        errors.dueDate = 'Esta data está distante demais do nascimento. Confira as duas.';
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    details: childDetailsSchema.parse({
      name,
      birthDate: draft.birthDate,
      dueDate: draft.dueDate || null,
      sexForCurves: draft.sexForCurves || null,
    }),
  };
}
