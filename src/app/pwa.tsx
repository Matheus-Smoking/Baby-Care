import { createContext, use, type ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/ui/button';

const OfflineReady = createContext(false);
export const useOfflineReady = () => use(OfflineReady);

/** Nunca recarrega sozinho: a pessoa pode estar no meio de um registro. */
export function PwaProvider({ children }: { children: ReactNode }) {
  const {
    offlineReady: [justCached],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const controlled = 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null;

  return (
    <OfflineReady value={justCached || controlled}>
      {needRefresh && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 bg-sunken px-5 py-2"
        >
          <p className="font-semibold">Nova versão disponível</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setNeedRefresh(false)}>
              Depois
            </Button>
            <Button onClick={() => void updateServiceWorker(true)}>Atualizar</Button>
          </div>
        </div>
      )}
      {children}
    </OfflineReady>
  );
}
