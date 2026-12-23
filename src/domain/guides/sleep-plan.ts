import { z } from 'zod';
import { daysBetween, isCivilDate, type CivilDate } from '../time/civil-date';
import type { SourceId } from './guides';

/** Antes disso a fonte não orienta ensinar a dormir: o plano mostra só o básico. */
export const PLAN_MIN_MONTHS = 4;
export const PLAN_MAX_MONTHS = 24;
/** Prazo nosso para comparar os registros de antes e depois. */
export const REVIEW_DAYS = 7;

export const goalSchema = z.enum(['settle', 'nights', 'naps']);
export type Goal = z.infer<typeof goalSchema>;
export const goalLabels: Record<Goal, string> = {
  settle: 'Adormecer com mais calma',
  nights: 'Noites mais tranquilas',
  naps: 'Sonecas mais regulares',
};

/** Qualquer resposta interrompe o plano. Não são guardadas. */
export const CONCERNS = [
  { id: 'breathing', label: 'Tem dificuldade para respirar ou faz pausas', urgent: true },
  { id: 'fever', label: 'Está com febre ou parece doente', urgent: false },
  { id: 'feeding', label: 'Mama pouco ou não está ganhando peso', urgent: false },
  { id: 'condition', label: 'Tem um problema de saúde em acompanhamento', urgent: false },
  { id: 'worry', label: 'Outra coisa na saúde preocupa você', urgent: false },
] as const;
export type ConcernId = (typeof CONCERNS)[number]['id'];

export interface PlanStep {
  id: string;
  text: string;
  reason: string;
  source: SourceId;
}
const SAFE: PlanStep = {
  id: 'safe',
  text: 'Confira o berço: barriga para cima, superfície firme e nada solto dentro.',
  reason: 'Reduz o risco de morte durante o sono. Vale para todo sono, também nas sonecas.',
  source: 'cdc',
};
const ROUTINE: PlanStep = {
  id: 'routine',
  text: 'Faça a mesma sequência curta toda noite, como banho, pijama, história e luz baixa.',
  reason: 'Uma sequência simples e calma pode ajudar o bebê a se acalmar.',
  source: 'nhs',
};
const DROWSY: PlanStep = {
  id: 'drowsy',
  text: 'Coloque no berço com sono, mas ainda acordado.',
  reason: 'Ajuda a aprender a adormecer na própria cama.',
  source: 'aap',
};
const CUES: PlanStep = {
  id: 'cues',
  text: 'Observe bocejos, olhos esfregados e olhar parado, e anote o horário.',
  reason: 'Os sinais mostram quando o tempo acordado está chegando ao limite.',
  source: 'cleveland',
};
const STEPS: Record<Goal, readonly PlanStep[]> = {
  settle: [
    SAFE,
    ROUTINE,
    DROWSY,
    {
      id: 'calm',
      text: 'Evite brincadeiras agitadas logo antes de dormir.',
      reason: 'Muita agitação perto da hora de dormir pode despertar a criança de novo.',
      source: 'nhs',
    },
  ],
  nights: [
    SAFE,
    {
      id: 'quiet',
      text: 'À noite, alimente e troque com pouca luz, falando baixo.',
      reason: 'Estimular menos ajuda o bebê a voltar a dormir.',
      source: 'aap',
    },
    {
      id: 'daytime',
      text: 'De dia, converse, leia e brinque bastante nos momentos acordado.',
      reason: 'Mais tempo ativo de dia favorece trechos maiores de sono à noite.',
      source: 'aap',
    },
    DROWSY,
  ],
  naps: [
    SAFE,
    CUES,
    {
      id: 'before',
      text: 'Quando notar o padrão, comece a soneca uns 5 minutos antes da hora em que os sinais aparecem.',
      reason: 'O bebê vai para o berço com sono, sem passar do ponto.',
      source: 'cleveland',
    },
  ],
};
export const stepsOf = (goal: Goal) => STEPS[goal];

export type PlanAnswer =
  | { kind: 'urgent' }
  | { kind: 'doctor' }
  /** Fora da idade: só o básico, sem mudança gradual. */
  | { kind: 'too-young' }
  | { kind: 'too-old' }
  | { kind: 'plan'; steps: readonly PlanStep[] };

export function answerPlan(months: number, concerns: readonly ConcernId[], goal: Goal): PlanAnswer {
  if (CONCERNS.some(({ id, urgent }) => urgent && concerns.includes(id))) return { kind: 'urgent' };
  if (concerns.length > 0) return { kind: 'doctor' };
  if (months < PLAN_MIN_MONTHS) return { kind: 'too-young' };
  if (months >= PLAN_MAX_MONTHS) return { kind: 'too-old' };
  return { kind: 'plan', steps: stepsOf(goal) };
}
export const BASICS: readonly PlanStep[] = [SAFE, CUES];

const STEP_IDS = new Set(Object.values(STEPS).flatMap((steps) => steps.map(({ id }) => id)));

export const sleepPlanSchema = z.object({
  goal: goalSchema,
  startedOn: z.string().refine(isCivilDate),
  /** Passo que não existe mais é ignorado, sem perder o plano. */
  done: z.array(z.string()).transform((ids) => ids.filter((id) => STEP_IDS.has(id))),
});
export type SleepPlan = z.infer<typeof sleepPlanSchema>;

export const reviewDue = ({ startedOn }: SleepPlan, today: CivilDate) =>
  daysBetween(startedOn, today) >= REVIEW_DAYS;
