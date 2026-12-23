import { z } from 'zod';
import {
  FUTURE_TOLERANCE,
  MAX_DURATION,
  recordSchema,
  type BabyEvent,
  type BabyRecord,
} from '../events/event';
import { milestoneIdSchema, milestoneSchema, type Milestone } from '../milestones/milestones';
import { childDetailsSchema, type Child, type ChildDetails } from '../family/child';
import { careSettingsSchema } from '../family/care';
import { sleepPlanSchema } from '../guides/sleep-plan';
import { routineSchema } from '../routine/routine';
import { sleepSettingsSchema } from '../sleep/settings';

export const BACKUP_FORMAT = 1;
/** As fotos pesam até 80 KB cada. */
export const BACKUP_MAX_BYTES = 80_000_000;

/** Identificadores gerados pelo Firestore. Outro formato não pode virar caminho no banco. */
const documentId = z.string().regex(/^[A-Za-z0-9]{20}$/);
const photo = z
  .string()
  .max(80_000)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/);

/** `e-{registro}` ou `m-{conquista}`, como no banco. */
const photoName = /^[em]-[A-Za-z0-9-]{1,40}$/;
const milestoneItem = milestoneSchema.extend({ id: milestoneIdSchema });

const fileSchema = z.object({
  app: z.literal('baby-care'),
  format: z.number().int(),
  exportedAt: z.string(),
  timeZone: z.string().min(1),
  children: z.array(
    z.object({
      id: documentId,
      details: childDetailsSchema,
      sleepSettings: sleepSettingsSchema.nullable().catch(null),
      careSettings: careSettingsSchema.nullable().catch(null).default(null),
      routine: routineSchema.nullable().catch(null).default(null),
      sleepPlan: sleepPlanSchema.nullable().catch(null).default(null),
      photo: z.unknown(),
      events: z.array(z.unknown()),
      // Ausentes em arquivos anteriores à versão 0.6.
      milestones: z.array(z.unknown()).default([]),
      photos: z.record(z.string(), z.unknown()).default({}),
    }),
  ),
});
const eventMeta = z.object({ id: documentId, createdAt: z.number().int().nonnegative() });

export type BackupEvent = BabyRecord & { id: string; createdAt: number };
/** Ajustes guardados na própria criança. */
export type ChildSettings = Pick<Child, 'sleepSettings' | 'careSettings' | 'routine' | 'sleepPlan'>;
interface ChildExtras extends ChildSettings {
  milestones: Milestone[];
  /** Fotos de refeições e conquistas. */
  photos: Record<string, string>;
}
export interface BackupChild extends ChildExtras {
  id: string;
  details: ChildDetails;
  photo: string | null;
  events: BackupEvent[];
}
export interface Backup {
  exportedAt: string;
  children: BackupChild[];
}

export interface ExportedChild extends ChildExtras {
  id: string;
  details: ChildDetails;
  photo: string | null;
  events: BabyEvent[];
}
export interface ExportSource {
  timeZone: string;
  children: ExportedChild[];
  /** Nome de quem registrou; o identificador da conta não sai no arquivo. */
  authorOf: (uid: string) => string;
}

export function toBackupFile({ timeZone, children, authorOf }: ExportSource, now: number): string {
  return JSON.stringify(
    {
      app: 'baby-care',
      format: BACKUP_FORMAT,
      exportedAt: new Date(now).toISOString(),
      timeZone,
      children: children.map(({ events, ...child }) => ({
        ...child,
        events: events.map(({ createdBy, ...event }) => ({
          ...event,
          author: authorOf(createdBy),
        })),
      })),
    },
    null,
    1,
  );
}

export type ParsedBackup =
  | { ok: false; reason: 'unreadable' | 'newer' }
  /** `invalid`: registros do arquivo que serão ignorados. */
  | { ok: true; backup: Backup; invalid: number };

const acceptable = ({ startAt, endAt }: BabyRecord, now: number) =>
  Math.max(startAt, endAt ?? 0) <= now + FUTURE_TOLERANCE &&
  (endAt === null || endAt - startAt <= MAX_DURATION);

/** O arquivo pode ter sido editado: nada dele é aceito sem conferência. */
export function parseBackup(text: string, now: number): ParsedBackup {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  const file = fileSchema.safeParse(json);
  if (!file.success) return { ok: false, reason: 'unreadable' };
  if (file.data.format > BACKUP_FORMAT) return { ok: false, reason: 'newer' };

  let invalid = 0;
  const children = new Map<string, BackupChild>();
  for (const child of file.data.children) {
    const events = new Map<string, BackupEvent>();
    for (const item of child.events) {
      const record = recordSchema.safeParse(item);
      const meta = eventMeta.safeParse(item);
      if (record.success && meta.success && acceptable(record.data, now)) {
        const createdAt = Math.min(meta.data.createdAt, now);
        events.set(meta.data.id, { ...record.data, id: meta.data.id, createdAt });
      } else invalid += 1;
    }
    const milestones = new Map<string, Milestone>();
    for (const item of child.milestones) {
      const milestone = milestoneItem.safeParse(item);
      // A regra do banco recusa data futura, e com ela o lote inteiro.
      if (milestone.success && Date.parse(milestone.data.achievedOn) <= now)
        milestones.set(milestone.data.id, milestone.data);
      else invalid += 1;
    }
    const photos: Record<string, string> = {};
    for (const [name, value] of Object.entries(child.photos)) {
      const picture = photo.safeParse(value);
      if (photoName.test(name) && picture.success) photos[name] = picture.data;
    }
    const image = photo.safeParse(child.photo);
    children.set(child.id, {
      id: child.id,
      details: child.details,
      sleepSettings: child.sleepSettings,
      careSettings: child.careSettings,
      routine: child.routine,
      sleepPlan: child.sleepPlan,
      photo: image.success ? image.data : null,
      events: [...events.values()],
      milestones: [...milestones.values()],
      photos,
    });
  }
  return {
    ok: true,
    invalid,
    backup: { exportedAt: file.data.exportedAt, children: [...children.values()] },
  };
}

export interface RestorePlan {
  child: BackupChild;
  /** A criança não está na família e será criada. */
  isNew: boolean;
  /** Só o que falta: o que já existe nunca é alterado. */
  missing: BackupEvent[];
  missingMilestones: Milestone[];
}

/** `existing`: registros atuais de cada criança da família; conquistas com `m-` na frente. */
export const planRestore = (
  backup: Backup,
  existing: ReadonlyMap<string, ReadonlySet<string>>,
): RestorePlan[] =>
  backup.children.map((child) => {
    const current = existing.get(child.id);
    return {
      child,
      isNew: !current,
      missing: child.events.filter(({ id }) => !current?.has(id)),
      missingMilestones: child.milestones.filter(({ id }) => !current?.has(`m-${id}`)),
    };
  });
