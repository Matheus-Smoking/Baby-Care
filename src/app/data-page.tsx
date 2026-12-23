import { useState } from 'react';
import type { AuthUser } from '@/data/auth';
import { readEventIds, readEverything, restore } from '@/data/backup-repository';
import { eraseChild, eraseFamily } from '@/data/erasure';
import { leaveFamily } from '@/data/member-repository';
import { BACKUP_MAX_BYTES, parseBackup, planRestore, toBackupFile } from '@/domain/backup/backup';
import { toCsv } from '@/domain/backup/csv';
import { plural } from '@/domain/events/describe';
import type { Child } from '@/domain/family/child';
import { canEdit, memberName, type Family } from '@/domain/family/family';
import { civilDateAt } from '@/domain/time/civil-date';
import {
  DataScreen,
  type ExportFormat,
  type RestorePreview,
} from '@/features/settings/data-screen';
import { useErasure } from './erasure';
import { accountSteps, LAST_BACKUP, startOver } from './leave';
import { useOnline } from './use-online';

function download(name: string, type: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // O Safari ainda lê o endereço depois do clique.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const formatDate = (at: number | string) =>
  Number.isNaN(new Date(at).getTime())
    ? 'data desconhecida'
    : new Date(at).toLocaleDateString('pt-BR');

interface DataPageProps {
  user: AuthUser;
  family: Family;
  siblings: Child[];
  child: Child | undefined;
}

export function DataPage({ user, family, siblings, child }: DataPageProps) {
  const { uid } = user;
  const { timeZone } = family;
  const isOwner = family.ownerId === uid;
  const erase = useErasure();
  const online = useOnline();
  const [lastBackup, setLastBackup] = useState(() => localStorage.getItem(LAST_BACKUP));

  const onExport = async (format: ExportFormat) => {
    const { children, unreadable } = await readEverything(family.id, siblings);
    const source = { timeZone, children, authorOf: (id: string) => memberName(family, id) };
    const now = Date.now();
    const name = `baby-care-${civilDateAt(now, timeZone)}`;
    if (format === 'csv') download(`${name}.csv`, 'text/csv;charset=utf-8', toCsv(source));
    else {
      const file = toBackupFile(source, now);
      // Todo o conteúdo pesado é base64: um caractere por byte.
      if (file.length > BACKUP_MAX_BYTES)
        return 'O backup passou de 80 MB e não caberia de volta. Apague algumas fotos e tente de novo.';
      download(`${name}.json`, 'application/json', file);
      localStorage.setItem(LAST_BACKUP, formatDate(now));
      setLastBackup(formatDate(now));
    }
    return unreadable > 0
      ? `Atenção: ${plural(unreadable, 'registro não pôde ser lido e ficou', 'registros não puderam ser lidos e ficaram')} de fora.`
      : null;
  };

  const onOpenBackup = async (file: File): Promise<RestorePreview | string> => {
    if (file.size > BACKUP_MAX_BYTES) return 'O arquivo é grande demais para ser um backup.';
    const parsed = parseBackup(await file.text(), Date.now());
    if (!parsed.ok) {
      return parsed.reason === 'newer'
        ? 'Este backup é de uma versão mais nova. Atualize o aplicativo.'
        : 'Este arquivo não é um backup do Baby Care ou está danificado.';
    }
    const existing = new Map<string, Set<string>>();
    for (const { id } of siblings)
      existing.set(id, await readEventIds({ familyId: family.id, childId: id }));
    const plans = planRestore(parsed.backup, existing);
    return {
      exportedAt: formatDate(parsed.backup.exportedAt),
      invalid: parsed.invalid,
      children: plans.map(({ child: item, isNew, missing, missingMilestones }) => ({
        name: item.details.name,
        isNew,
        missing: missing.length + missingMilestones.length,
        existing:
          item.events.length + item.milestones.length - missing.length - missingMilestones.length,
      })),
      run: (onProgress) => restore(uid, family.id, timeZone, plans, onProgress),
    };
  };

  return (
    <DataScreen
      online={online}
      childName={child?.name ?? null}
      editable={canEdit(family.members[uid])}
      isOwner={isOwner}
      shared={Object.keys(family.members).length > 1}
      lastBackup={lastBackup}
      onExport={onExport}
      onOpenBackup={onOpenBackup}
      onEraseChild={() => {
        if (!child) return;
        erase({
          title: `Apagando ${child.name}`,
          identity: true,
          steps: [(progress) => eraseChild(uid, family.id, child.id, progress)],
          done: 'Criança e registros apagados',
        });
      }}
      onEraseFamily={() =>
        erase({
          title: 'Apagando a família',
          identity: true,
          steps: [(progress) => eraseFamily(uid, family.id, progress), () => startOver('#/')],
        })
      }
      onEraseAccount={() =>
        erase({
          title: 'Excluindo sua conta',
          identity: true,
          steps: [
            (progress) =>
              isOwner ? eraseFamily(uid, family.id, progress) : leaveFamily(family.id, uid),
            ...accountSteps(user.email),
          ],
        })
      }
    />
  );
}
