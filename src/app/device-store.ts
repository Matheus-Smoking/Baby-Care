import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { z } from 'zod';

/** Preferências só deste aparelho. O prefixo permite apagar todas ao sair da conta. */
const PREFIX = 'baby-care:pref:';
const CHANGED = 'baby-care:pref-changed';

export const readStored = (name: string) => localStorage.getItem(PREFIX + name);
export function writeStored(name: string, value: unknown) {
  localStorage.setItem(PREFIX + name, JSON.stringify(value));
  // O evento "storage" do navegador só chega às outras abas.
  window.dispatchEvent(new Event(CHANGED));
}
export function clearStored() {
  for (const key of Object.keys(localStorage))
    if (key.startsWith(PREFIX)) localStorage.removeItem(key);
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
