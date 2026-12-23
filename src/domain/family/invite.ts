import { z } from 'zod';
import { HOUR } from '../time/clock';

/** O mesmo prazo das regras do Firestore, contado pela hora do servidor. */
export const INVITE_LIFETIME = 72 * HOUR;

export const inviteRoleSchema = z.enum(['caregiver', 'viewer']);
export type InviteRole = z.infer<typeof inviteRoleSchema>;

export const inviteSchema = z.object({
  email: z.string(),
  role: inviteRoleSchema,
  childId: z.string(),
  invitedBy: z.string(),
  invitedByName: z.string(),
  createdAt: z.number(),
});
export interface Invite extends z.infer<typeof inviteSchema> {
  id: string;
}

export const isExpired = ({ createdAt }: Pick<Invite, 'createdAt'>, now: number) =>
  now >= createdAt + INVITE_LIFETIME;

/** E-mail em minúsculas, como as regras comparam, ou `null` se não parecer um. */
export function normalizeEmail(text: string): string | null {
  const email = text.trim().toLowerCase();
  return email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
}

/** 128 bits em hexadecimal: impossível de adivinhar. */
export const INVITE_ID = /^[0-9a-f]{32}$/;
export const invitePath = (familyId: string, inviteId: string) =>
  `/convite/${familyId}/${inviteId}`;
