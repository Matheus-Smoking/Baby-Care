import { z } from 'zod';
import { HOUR, MINUTE } from '../time/clock';

/** Instantes são milissegundos UTC; o Firestore guarda os principais como Timestamp. */
const instant = z.number().int().nonnegative().max(8.64e15);
export const NOTE_MAX = 500;
/** Folga para relógios de aparelhos diferentes. A mesma das regras do Firestore. */
export const FUTURE_TOLERANCE = 5 * MINUTE;
export const MAX_DURATION = 48 * HOUR;

export const sleepKindSchema = z.enum(['nap', 'night']);
export type SleepKind = z.infer<typeof sleepKindSchema>;
const kindSource = z.enum(['auto', 'user']);

export const sleepDataSchema = z.object({
  kind: sleepKindSchema,
  kindSource,
  wakings: z.record(z.string(), z.object({ startAt: instant, endAt: instant })),
});
export type SleepData = z.infer<typeof sleepDataSchema>;

export const sideSchema = z.enum(['left', 'right']);
export type Side = z.infer<typeof sideSchema>;
const segmentSchema = z.object({ side: sideSchema, startAt: instant, endAt: instant });
export type NursingSegment = z.infer<typeof segmentSchema>;

export const BOTTLE_MAX_ML = 500;
export const milkSchema = z.enum(['breast', 'formula', 'mixed', 'other']);
export type Milk = z.infer<typeof milkSchema>;

export const poopColorSchema = z.enum(['yellow', 'green', 'brown', 'black', 'red', 'white']);
export type PoopColor = z.infer<typeof poopColorSchema>;
export const consistencySchema = z.enum(['liquid', 'soft', 'firm']);
export type Consistency = z.infer<typeof consistencySchema>;

const common = { startAt: instant, note: z.string().min(1).max(NOTE_MAX).nullable() };

/** O que a pessoa registra, sem identificação nem autoria. */
export const recordSchema = z
  .discriminatedUnion('type', [
    z.object({ ...common, type: z.literal('sleep'), endAt: instant, data: sleepDataSchema }),
    z.object({
      ...common,
      type: z.literal('nursing'),
      endAt: instant,
      data: z.object({ segments: z.array(segmentSchema).min(1).max(100) }),
    }),
    z.object({
      ...common,
      type: z.literal('bottle'),
      endAt: z.null(),
      data: z.object({ amountMl: z.number().int().min(1).max(BOTTLE_MAX_ML), milk: milkSchema }),
    }),
    z.object({
      ...common,
      type: z.literal('diaper'),
      endAt: z.null(),
      data: z
        .object({
          pee: z.boolean(),
          poop: z.boolean(),
          color: poopColorSchema.nullable(),
          consistency: consistencySchema.nullable(),
        })
        .refine(({ pee, poop }) => pee || poop),
    }),
  ])
  .refine(({ startAt, endAt }) => endAt === null || endAt > startAt);

export type BabyRecord = z.infer<typeof recordSchema>;
export type EventType = BabyRecord['type'];
export type RecordOf<T extends EventType> = Extract<BabyRecord, { type: T }>;

export type BabyEvent<T extends EventType = EventType> = RecordOf<T> & {
  id: string;
  createdBy: string;
  createdAt: number;
};

export const isType =
  <T extends EventType>(type: T) =>
  (event: BabyEvent): event is BabyEvent<T> =>
    event.type === type;

// ---- Cronômetros: um por tipo e criança

const timerCommon = {
  /** Identificador definitivo do registro que este cronômetro vai gerar. */
  eventId: z.string().min(1),
  active: z.boolean(),
  startAt: instant,
  createdBy: z.string(),
  createdAt: instant,
};
export const sleepTimerSchema = z.object({
  ...timerCommon,
  data: z.object({
    kind: sleepKindSchema,
    kindSource,
    wakings: z.record(z.string(), z.object({ startAt: instant, endAt: instant.nullable() })),
  }),
});
export type SleepTimer = z.infer<typeof sleepTimerSchema>;

const openSegment = segmentSchema.extend({ endAt: instant.nullable() });
export type OpenSegment = z.infer<typeof openSegment>;
export const nursingTimerSchema = z.object({
  ...timerCommon,
  data: z.object({ segments: z.array(openSegment).min(1).max(100) }),
});
export type NursingTimer = z.infer<typeof nursingTimerSchema>;

// ---- Conferência de horários

export type TimeErrors = Partial<Record<'startAt' | 'endAt', string>>;

/** `endAt` ausente: registro sem duração. */
export function checkTimes(
  times: { startAt: number | null; endAt?: number | null },
  { now, birthAt }: { now: number; birthAt: number },
): TimeErrors {
  const errors: TimeErrors = {};
  const { startAt, endAt } = times;
  if (startAt === null) errors.startAt = 'Informe data e hora.';
  else if (startAt > now + FUTURE_TOLERANCE) errors.startAt = 'O horário não pode ser no futuro.';
  else if (startAt < birthAt) errors.startAt = 'O horário é anterior ao nascimento.';
  if (endAt === undefined) return errors;
  if (endAt === null) errors.endAt = 'Informe data e hora.';
  else if (endAt > now + FUTURE_TOLERANCE) errors.endAt = 'O horário não pode ser no futuro.';
  else if (startAt !== null && endAt <= startAt)
    errors.endAt = 'O fim precisa vir depois do início.';
  else if (startAt !== null && endAt - startAt > MAX_DURATION)
    errors.endAt = 'O registro passa de 48 horas. Confira as datas.';
  return errors;
}

export const cleanNote = (note: string) => note.trim().slice(0, NOTE_MAX) || null;
