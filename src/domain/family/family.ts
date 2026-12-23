import { z } from 'zod';

export const roleSchema = z.enum(['owner', 'caregiver', 'viewer']);
export type Role = z.infer<typeof roleSchema>;

export const familySchema = z.object({
  name: z.string().min(1).max(60),
  ownerId: z.string().min(1),
  members: z.record(z.string(), roleSchema),
  /** Como cada pessoa aparece para a família. Famílias antigas não têm. */
  names: z.record(z.string(), z.string()).default({}),
  timeZone: z.string().min(1),
});
export interface Family extends z.infer<typeof familySchema> {
  id: string;
  /** Exclusão começou e ainda não terminou: ninguém mais grava. */
  deleting: boolean;
}

export const canEdit = (role: Role | undefined) => role === 'owner' || role === 'caregiver';

export const roleLabels: Record<Role, string> = {
  owner: 'Responsável',
  caregiver: 'Cuidador',
  viewer: 'Só acompanha',
};

export const MEMBER_NAME_MAX = 40;
export const cleanMemberName = (name: string) => name.trim().slice(0, MEMBER_NAME_MAX).trim();

/** Nome de quem registrou. Quem saiu deixa os registros, mas não o nome. */
export const memberName = ({ members, names }: Pick<Family, 'members' | 'names'>, uid: string) => {
  const role = members[uid];
  return role ? (names[uid] ?? roleLabels[role]) : 'Quem saiu da família';
};
