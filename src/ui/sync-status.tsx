import { Cloud, CloudCheck, CloudOff, CloudUpload } from 'lucide-react';

export type SyncState = 'synced' | 'pending' | 'offline' | 'offline-pending';

const states = {
  synced: { Icon: CloudCheck, text: 'Sincronizado' },
  pending: { Icon: CloudUpload, text: 'Enviando' },
  offline: { Icon: Cloud, text: 'Sem internet' },
  'offline-pending': {
    Icon: CloudOff,
    text: 'Salvo no aparelho. Será enviado quando a internet voltar',
  },
};

/** "Salvo no aparelho" e "Sincronizado" são coisas diferentes e aparecem como tal. */
export function SyncStatus({ state }: { state: SyncState }) {
  const { Icon, text } = states[state];
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-muted">
      <Icon aria-hidden size={18} className="shrink-0" />
      {text}
    </p>
  );
}
