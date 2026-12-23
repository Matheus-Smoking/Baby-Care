import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

interface ToastInput {
  message: string;
  action?: { label: string; onClick: () => void };
}
interface ToastState extends ToastInput {
  id: number;
}

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);

export const TOAST_MS = 6000;
export const TOAST_WITH_ACTION_MS = 10_000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const show = useCallback(
    (input: ToastInput) => setToast((previous) => ({ ...input, id: (previous?.id ?? 0) + 1 })),
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.action ? TOAST_WITH_ACTION_MS : TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const content = useMemo(() => {
    if (!toast) return null;
    const { action } = toast;
    return (
      <div className="pointer-events-auto flex animate-sheet items-center gap-2 rounded-2xl bg-text py-1 pr-1 pl-5 text-surface shadow-card">
        <span className="py-3 pr-4">{toast.message}</span>
        {action && (
          <button
            type="button"
            className="min-h-12 rounded-xl px-4 font-semibold underline underline-offset-4 focus-visible:outline-surface"
            onClick={() => {
              setToast(null);
              action.onClick();
            }}
          >
            {action.label}
          </button>
        )}
      </div>
    );
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none print:hidden fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-60 flex justify-center px-4 md:bottom-6"
      >
        {content}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  const show = use(ToastContext);
  if (!show) throw new Error('useToast precisa estar dentro de ToastProvider');
  return show;
}
