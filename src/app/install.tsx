import { Download } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';

/** Só o Chrome e parecidos têm este evento, e ele ainda não está nos tipos do TypeScript. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>;
}

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
function setOffer(next: InstallEvent | null) {
  offer = next;
  for (const listener of listeners) listener();
}

/** Chamado na abertura: o navegador só oferece uma vez, logo no começo. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setOffer(event as InstallEvent);
  });
  window.addEventListener('appinstalled', () => setOffer(null));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const installed = () =>
  matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true);
const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** Some quando já está instalado ou quando o navegador não oferece instalação. */
export function InstallCard() {
  const event = useSyncExternalStore(subscribe, () => offer);
  if (installed() || (!event && !isApple())) return null;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="font-semibold">Instalar no aparelho</h2>
      {event ? (
        <>
          <p className="text-muted">
            Abre direto pelo ícone, em tela cheia. Segurar o ícone mostra atalhos de registro.
          </p>
          <Button
            variant="secondary"
            onClick={() => {
              setOffer(null);
              void event.prompt();
            }}
          >
            <Download aria-hidden size={20} />
            Instalar
          </Button>
        </>
      ) : (
        <p className="text-muted">
          No iPhone ou iPad, abra no Safari, toque em Compartilhar e depois em Adicionar à Tela de
          Início.
        </p>
      )}
    </Card>
  );
}
