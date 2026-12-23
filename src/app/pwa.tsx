import type { ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from '@/ui/button';

/** Nunca recarrega sozinho: a pessoa pode estar no meio de um registro. */
export function PwaProvider({ children }: { children: ReactNode }) {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  return (
    <>
      {needRefresh && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 bg-sunken px-5 py-2 print:hidden"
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
    </>
  );
}
