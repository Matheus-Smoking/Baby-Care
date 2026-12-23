import { useSyncExternalStore } from 'react';

// Um só relógio para toda a interface: existe apenas enquanto algo o observa
// e para com a tela oculta, para poupar bateria.
const listeners = new Set<() => void>();
let interval: ReturnType<typeof setInterval> | undefined;

const tick = () => listeners.forEach((listener) => listener());
const sync = () => {
  clearInterval(interval);
  interval = undefined;
  if (listeners.size > 0 && !document.hidden) interval = setInterval(tick, 1000);
};
const onVisibility = () => {
  sync();
  tick();
};
const subscribe = (listener: () => void) => {
  if (listeners.size === 0) document.addEventListener('visibilitychange', onVisibility);
  listeners.add(listener);
  if (interval === undefined) sync();
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    document.removeEventListener('visibilitychange', onVisibility);
    sync();
  };
};
const currentSecond = () => Math.floor(Date.now() / 1000);

export function formatClock(totalSeconds: number) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  const rest = `${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`;
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${rest}` : rest;
}

/** Deriva de `startAt` (ms): recarregar ou bloquear a tela não perde a contagem. */
export function Timer({ startAt, label }: { startAt: number; label: string }) {
  const now = useSyncExternalStore(subscribe, currentSecond);
  return (
    <span role="timer" aria-label={label} className="tabular-nums">
      {formatClock(now - Math.floor(startAt / 1000))}
    </span>
  );
}
