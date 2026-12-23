import { CloudCheck, CloudDownload, Tag, Wifi, WifiOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Card, StatTile } from '@/ui/card';
import { useOfflineReady } from './pwa';
import { ThemePicker } from './theme-picker';

const subscribeOnline = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

/** Página técnica da F0. Mostra só estados reais; dá lugar à entrada na F1. */
export function FoundationPage() {
  const online = useSyncExternalStore(subscribeOnline, () => navigator.onLine);
  const offlineReady = useOfflineReady();
  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Baby Care</h1>
        <p className="mt-2 max-w-prose text-muted">
          A base do aplicativo está no ar. O login e os registros do bebê chegam nas próximas
          etapas.
        </p>
      </header>
      <section aria-label="Estado do aplicativo" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          icon={online ? <Wifi size={18} /> : <WifiOff size={18} />}
          label="Conexão"
          value={online ? 'Conectado' : 'Sem internet'}
        />
        <StatTile
          icon={offlineReady ? <CloudCheck size={18} /> : <CloudDownload size={18} />}
          label="Uso offline"
          value={offlineReady ? 'Pronto' : 'Ainda não'}
          detail={offlineReady ? 'Abre sem internet' : 'Preparando este aparelho'}
        />
        <StatTile
          icon={<Tag size={18} />}
          label="Versão"
          value={__APP_VERSION__}
          detail={__APP_COMMIT__}
        />
      </section>
      <Card>
        <ThemePicker />
        <p className="mt-3 text-sm text-muted">
          O tema Noite usa pouco brilho e tons quentes, para olhar o celular no quarto escuro.
        </p>
      </Card>
    </div>
  );
}
