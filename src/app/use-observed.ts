import { useCallback, useEffect, useState } from 'react';

export type Subscribe<T> = (next: (value: T) => void, fail: (error: Error) => void) => () => void;

export type Observed<T> =
  | { status: 'loading' }
  | { status: 'ready'; value: T }
  | { status: 'error'; error: Error; retry: () => void };

type Result<T> = { value: T } | { error: Error };

/** `subscribe` precisa ser estável (useCallback). Ao trocar, o valor antigo é descartado. */
export function useObserved<T>(subscribe: Subscribe<T>): Observed<T> {
  const [attempt, setAttempt] = useState(0);
  const [latest, setLatest] = useState<{ from: Subscribe<T>; result: Result<T> | null } | null>(
    null,
  );
  const retry = useCallback(() => {
    setLatest(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const fail = (error: Error) => {
      console.warn('Falha ao ler dados:', error.message);
      setLatest({ from: subscribe, result: { error } });
    };
    try {
      return subscribe((value) => setLatest({ from: subscribe, result: { value } }), fail);
    } catch (error) {
      // Ao sair, o banco fecha instantes antes de a página recarregar.
      fail(error instanceof Error ? error : new Error(String(error)));
      return undefined;
    }
  }, [subscribe, attempt]);

  if (latest?.from !== subscribe || !latest.result) return { status: 'loading' };
  return 'error' in latest.result
    ? { status: 'error', error: latest.result.error, retry }
    : { status: 'ready', value: latest.result.value };
}
