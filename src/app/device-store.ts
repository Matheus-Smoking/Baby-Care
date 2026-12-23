import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { z } from 'zod';
import { isSharedDevice } from '@/data/shared-device';

/** Preferências só deste aparelho. O prefixo permite apagar todas ao sair da conta. */
const PREFIX = 'baby-care:pref:';
const CHANGED = 'baby-care:pref-changed';

export const LAST_BACKUP = 'baby-care:last-backup';

/** Em aparelho compartilhado, some ao fechar o navegador, como a sessão. */
const storage = () => (isSharedDevice() ? sessionStorage : localStorage);

export const readStored = (name: string) => storage().getItem(PREFIX + name);
export function writeStored(name: string, value: unknown) {
  storage().setItem(PREFIX + name, JSON.stringify(value));
  // O evento "storage" do navegador só chega às outras abas.
  window.dispatchEvent(new Event(CHANGED));
}
/** Ao sair, e também na abertura sem ninguém conectado: a sessão pode ter acabado fora do app. */
export function clearStored() {
  for (const store of [localStorage, sessionStorage])
    for (const key of Object.keys(store))
      if (key.startsWith(PREFIX) || key === LAST_BACKUP) store.removeItem(key);
  window.dispatchEvent(new Event(CHANGED));
}

export function parseStored<T>(raw: string | null, schema: z.ZodType<T>, fallback: T): T {
  if (raw === null) return fallback;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

const subscribe = (listener: () => void) => {
  window.addEventListener('storage', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener(CHANGED, listener);
  };
};

/** `schema` e `fallback` precisam ser constantes. Valor ilegível volta ao padrão. */
export function useStored<T>(name: string, schema: z.ZodType<T>, fallback: T) {
  const raw = useSyncExternalStore(subscribe, () => readStored(name));
  const value = useMemo(() => parseStored(raw, schema, fallback), [raw, schema, fallback]);
  const set = useCallback((next: T) => writeStored(name, next), [name]);
  return [value, set] as const;
}
