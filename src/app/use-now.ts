import { useSyncExternalStore } from 'react';
import { civilDateAt } from '@/domain/time/civil-date';

const subscribe = (listener: () => void) => {
  const interval = setInterval(listener, 15_000);
  document.addEventListener('visibilitychange', listener);
  return () => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', listener);
  };
};

/** Vira sozinho à meia-noite, mesmo com o aplicativo aberto. */
export const useToday = (timeZone: string) =>
  useSyncExternalStore(subscribe, () => civilDateAt(Date.now(), timeZone));

export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Instante arredondado para o minuto: basta para "há 1 h 20 min" e evita redesenhar a cada segundo. */
export const useMinute = () =>
  useSyncExternalStore(subscribe, () => Math.floor(Date.now() / 60_000) * 60_000);
