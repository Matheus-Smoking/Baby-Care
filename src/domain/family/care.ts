import { z } from 'zod';
import { ACTIVITY_NAME_MAX, type EventType } from '../events/event';
import { sameNameKey } from '../events/names';

/** Atalhos que a família pode tirar da tela inicial. O sono fica: a previsão depende dele. */
export const shortcutSchema = z.enum([
  'nursing',
  'bottle',
  'diaper',
  'solids',
  'temperature',
  'medicine',
  'measurement',
  'pumping',
  'tummyTime',
  'activity',
  'potty',
]) satisfies z.ZodType<EventType>;
export type Shortcut = z.infer<typeof shortcutSchema>;

export const MAX_ACTIVITIES = 10;
export const careSettingsSchema = z.object({
  hidden: z.array(shortcutSchema).max(shortcutSchema.options.length),
  /** Atividades criadas pela família. */
  activities: z.array(z.string().trim().min(1).max(ACTIVITY_NAME_MAX)).max(MAX_ACTIVITIES),
});
export type CareSettings = z.infer<typeof careSettingsSchema>;

export const DEFAULT_CARE: CareSettings = { hidden: ['pumping', 'potty'], activities: [] };

/** `null` quando não dá para incluir: vazia, repetida ou lista cheia. */
export function withActivity(activities: readonly string[], typed: string): string[] | null {
  const name = typed.trim().slice(0, ACTIVITY_NAME_MAX);
  const repeated = activities.some((other) => sameNameKey(other) === sameNameKey(name));
  return !name || repeated || activities.length >= MAX_ACTIVITIES ? null : [...activities, name];
}
