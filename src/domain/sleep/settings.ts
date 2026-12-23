import { z } from 'zod';

/** Limites iguais aos das regras do Firestore. Tudo em minutos. */
export const AWAKE_LIMITS = { min: 15, max: 720 };
export const ADJUST_LIMIT = 30;
export const NAPS_LIMIT = 6;
export const NIGHT_START_LIMITS = { min: 17 * 60, max: 23 * 60 };
export const NIGHT_END_LIMITS = { min: 4 * 60, max: 10 * 60 };

const minutes = (min: number, max: number) => z.number().int().min(min).max(max);

const nightSchema = z.object({
  start: minutes(NIGHT_START_LIMITS.min, NIGHT_START_LIMITS.max),
  end: minutes(NIGHT_END_LIMITS.min, NIGHT_END_LIMITS.max),
});
/** Minutos do relógio em que a noite começa e termina. */
export type NightPeriod = z.infer<typeof nightSchema>;

export const sleepSettingsSchema = z.object({
  /** Tempo acordado definido pela família. `null`: referência da idade mais histórico. */
  awake: z
    .object({
      min: minutes(AWAKE_LIMITS.min, AWAKE_LIMITS.max),
      max: minutes(AWAKE_LIMITS.min, AWAKE_LIMITS.max),
    })
    .refine(({ min, max }) => min < max)
    .nullable(),
  /** Soma ou subtrai da estimativa automática. */
  adjust: minutes(-ADJUST_LIMIT, ADJUST_LIMIT),
  naps: minutes(0, NAPS_LIMIT).nullable(),
  night: nightSchema.nullable(),
});
export type SleepSettings = z.infer<typeof sleepSettingsSchema>;

export const AUTOMATIC: SleepSettings = { awake: null, adjust: 0, naps: null, night: null };
/** Heurística nossa, das 19h às 7h. */
export const DEFAULT_NIGHT: NightPeriod = { start: 19 * 60, end: 7 * 60 };

export const nightOf = (settings: SleepSettings | null) => settings?.night ?? DEFAULT_NIGHT;

export const isAutomatic = ({ awake, adjust, naps, night }: SleepSettings) =>
  awake === null && adjust === 0 && naps === null && night === null;

/** "19:30" */
export const clockOf = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;

/** `null` se o texto não for um horário. */
export function minuteOf(clock: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clock);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export type SettingsErrors = Partial<Record<'awake' | 'nightStart' | 'nightEnd', string>>;

export function checkSettings({ awake, night }: SleepSettings): SettingsErrors {
  const errors: SettingsErrors = {};
  if (awake && awake.min >= awake.max) errors.awake = 'O máximo precisa ser maior que o mínimo.';
  if (night && !nightSchema.shape.start.safeParse(night.start).success)
    errors.nightStart = 'Escolha entre 17:00 e 23:00.';
  if (night && !nightSchema.shape.end.safeParse(night.end).success)
    errors.nightEnd = 'Escolha entre 04:00 e 10:00.';
  return errors;
}
