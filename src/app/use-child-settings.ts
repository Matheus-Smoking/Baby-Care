import { updateChildSettings } from '@/data/family-repository';
import type { RecordScope } from '@/data/record-repository';
import type { ChildSettings } from '@/domain/backup/backup';
import type { Child } from '@/domain/family/child';
import { useSave } from './use-save';

const refused =
  'O banco recusou os ajustes. As regras novas do Firestore podem não ter sido publicadas.';

/** Grava ajustes da criança, com desfazer para os valores de antes. */
export function useChildSettings(
  { uid, familyId }: Pick<RecordScope, 'uid' | 'familyId'>,
  child: Child,
) {
  const save = useSave();
  const write = (change: Partial<ChildSettings>) =>
    updateChildSettings(uid, familyId, child.id, change);
  return (change: Partial<ChildSettings>, message: string) => {
    const before = Object.fromEntries(
      Object.keys(change).map((key) => [key, child[key as keyof ChildSettings]]),
    ) as Partial<ChildSettings>;
    save(write(change), { message, undo: () => save(write(before), { refused }), refused });
  };
}
