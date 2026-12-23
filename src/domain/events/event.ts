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

// ---- Medidas, saúde e refeições. Unidades inteiras: gramas, milímetros e décimos de grau.

export const MEASURE_LIMITS = {
  weightG: { min: 300, max: 40_000 },
  heightMm: { min: 200, max: 1_300 },
  headMm: { min: 150, max: 600 },
} as const;
const measure = ({ min, max }: { min: number; max: number }) =>
  z.number().int().min(min).max(max).nullable();
const measurementDataSchema = z
  .object({
    weightG: measure(MEASURE_LIMITS.weightG),
    heightMm: measure(MEASURE_LIMITS.heightMm),
    headMm: measure(MEASURE_LIMITS.headMm),
  })
  .refine((data) => Object.values(data).some((value) => value !== null));
export type MeasurementData = z.infer<typeof measurementDataSchema>;

export const TEMPERATURE_LIMITS = { min: 300, max: 450 };
export const siteSchema = z.enum(['axillary', 'ear', 'forehead', 'oral', 'rectal']);
export type TemperatureSite = z.infer<typeof siteSchema>;

export const MEDICINE_NAME_MAX = 60;
export const DOSE_MAX = 10_000;
export const doseUnitSchema = z.enum(['ml', 'drops', 'mg', 'tablet', 'puff', 'application']);
export type DoseUnit = z.infer<typeof doseUnitSchema>;

export const FOOD_NAME_MAX = 40;
export const MAX_FOODS = 12;
export const acceptanceSchema = z.enum(['liked', 'unsure', 'refused']);
export type Acceptance = z.infer<typeof acceptanceSchema>;
const foodSchema = z.object({
  name: z.string().trim().min(1).max(FOOD_NAME_MAX),
  acceptance: acceptanceSchema.nullable(),
});
export type Food = z.infer<typeof foodSchema>;
export const symptomSchema = z.enum([
  'rash',
  'swelling',
  'vomiting',
  'diarrhea',
  'cough',
  'breathing',
  'drowsy',
  'other',
]);
export type Symptom = z.infer<typeof symptomSchema>;

// ---- Ordenha, bruços, atividades e penico

export const PUMP_MAX_ML = 500;
const pumped = z.number().int().min(0).max(PUMP_MAX_ML).nullable();
/** O total cobre os lados informados; com os dois, é a soma deles. */
const pumpingDataSchema = z
  .object({
    leftMl: pumped,
    rightMl: pumped,
    totalMl: z
      .number()
      .int()
      .min(1)
      .max(2 * PUMP_MAX_ML),
  })
  .refine(({ leftMl, rightMl, totalMl }) =>
    leftMl !== null && rightMl !== null
      ? leftMl + rightMl === totalMl
      : totalMl >= (leftMl ?? rightMl ?? 0),
  );
export type PumpingData = z.infer<typeof pumpingDataSchema>;

export const ACTIVITY_NAME_MAX = 40;
export const activityKindSchema = z.enum(['bath', 'walk', 'reading', 'play', 'custom']);
export type ActivityKind = z.infer<typeof activityKindSchema>;
const activityDataSchema = z
  .object({
    kind: activityKindSchema,
    /** Só na atividade criada pela família. */
    name: z.string().trim().min(1).max(ACTIVITY_NAME_MAX).nullable(),
  })
  .refine(({ kind, name }) => (kind === 'custom') === (name !== null));
export type ActivityData = z.infer<typeof activityDataSchema>;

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
    z.object({
      ...common,
      type: z.literal('measurement'),
      endAt: z.null(),
      data: measurementDataSchema,
    }),
    z.object({
      ...common,
      type: z.literal('temperature'),
      endAt: z.null(),
      data: z.object({
        tenths: z.number().int().min(TEMPERATURE_LIMITS.min).max(TEMPERATURE_LIMITS.max),
        site: siteSchema,
      }),
    }),
    z.object({
      ...common,
      type: z.literal('medicine'),
      endAt: z.null(),
      data: z.object({
        name: z.string().trim().min(1).max(MEDICINE_NAME_MAX),
        dose: z.number().positive().max(DOSE_MAX),
        unit: doseUnitSchema,
        /** Próximo horário informado pela pessoa. O aplicativo nunca calcula. */
        nextAt: instant.positive().nullable(),
      }),
    }),
    z.object({
      ...common,
      type: z.literal('solids'),
      endAt: z.null(),
      data: z.object({
        foods: z.array(foodSchema).min(1).max(MAX_FOODS),
        symptoms: z.array(symptomSchema).max(symptomSchema.options.length),
        /** Há uma foto em `media`. Evita uma leitura por refeição só para descobrir. */
        photo: z.boolean(),
      }),
    }),
    z.object({
      ...common,
      type: z.literal('pumping'),
      endAt: instant.nullable(),
      data: pumpingDataSchema,
    }),
    z.object({
      ...common,
      type: z.literal('tummyTime'),
      endAt: instant,
      data: z.object({}),
    }),
    z.object({
      ...common,
      type: z.literal('contraction'),
      endAt: instant,
      data: z.object({}),
    }),
    z.object({
      ...common,
      type: z.literal('activity'),
      endAt: instant.nullable(),
      data: activityDataSchema,
    }),
    z.object({
      ...common,
      type: z.literal('potty'),
      endAt: z.null(),
      /** Os dois falsos: sentou e não fez. */
      data: z.object({ pee: z.boolean(), poop: z.boolean() }),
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

/** Ordenha, bruços e contração: só contam o tempo. */
export const plainTimerSchema = z.object({ ...timerCommon, data: z.object({}) });
export type PlainTimer = z.infer<typeof plainTimerSchema>;
export type PlainTimerKind = 'pumping' | 'tummyTime' | 'contraction';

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
