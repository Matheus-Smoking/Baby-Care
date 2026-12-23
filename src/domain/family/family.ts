import { z } from 'zod';

export const roleSchema = z.enum(['owner', 'caregiver', 'viewer']);
export type Role = z.infer<typeof roleSchema>;

export const familySchema = z.object({
  name: z.string().min(1).max(60),
  ownerId: z.string().min(1),
  members: z.record(z.string(), roleSchema),
  timeZone: z.string().min(1),
});
export interface Family extends z.infer<typeof familySchema> {
  id: string;
}

export const canEdit = (role: Role | undefined) => role === 'owner' || role === 'caregiver';
