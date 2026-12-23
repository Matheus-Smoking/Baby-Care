import { createContext, use, useCallback, useRef, useState, type ReactNode } from 'react';
import { confirmIdentity } from '@/data/auth';
import type { Progress } from '@/data/erasure';
import { signInMessages } from '@/features/auth/login-screen';
import { plural } from '@/domain/events/describe';
import { Button } from '@/ui/button';
import { ErrorState } from '@/ui/states';
import { useToast } from '@/ui/toast';

export interface ErasureJob {
  title: string;
  /** Pede para confirmar a conta. Retomar o que já começou não precisa. */
  identity: boolean;
  /** Em ordem. Repetir após uma falha continua do passo que falhou. */
  steps: ((onProgress: Progress) => Promise<unknown>)[];
  done?: string;
}

const Context = createContext<((job: ErasureJob) => void) | null>(null);

/** Fica acima das telas: durante a exclusão, a família e o perfil somem debaixo delas. */
export function ErasureProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [job, setJob] = useState<ErasureJob | null>(null);
  const [removed, setRemoved] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const next = useRef(0);

  const run = useCallback(
    async (current: ErasureJob) => {
      setJob(current);
      setFailure(null);
      try {
        // Primeiro de tudo: o navegador só abre a janela do Google logo após o toque.
        const refused = current.identity ? await confirmIdentity() : null;
        if (refused === 'popup-closed') {
          if (next.current === 0) setJob(null);
          else setFailure('A confirmação foi fechada antes do fim.');
          return;
        }
        if (refused) {
          setFailure(signInMessages[refused]);
          return;
        }
        for (; next.current < current.steps.length; next.current += 1)
          await current.steps[next.current]?.((count) => setRemoved((n) => n + count));
      } catch (error) {
        console.warn('Exclusão interrompida:', error);
        setFailure('Parou no meio. Confira a internet e continue: o que falta será apagado.');
        return;
      }
      setJob(null);
      if (current.done) toast({ message: current.done });
    },
    [toast],
  );
  const start = useCallback(
    (current: ErasureJob) => {
      next.current = 0;
      setRemoved(0);
      void run(current);
    },
    [run],
  );

  if (job && failure) {
    return (
      <div>
        <ErrorState title={job.title} retryLabel="Continuar" onRetry={() => void run(job)}>
          {failure}
        </ErrorState>
        <Button variant="ghost" className="mx-auto flex" onClick={() => setJob(null)}>
          Voltar
        </Button>
      </div>
    );
  }
  if (job) {
    return (
      <div role="status" className="flex flex-col items-center gap-2 py-16 text-center">
        <h1 className="text-xl font-semibold">{job.title}</h1>
        <p className="text-muted">
          {removed > 0
            ? `${plural(removed, 'item apagado', 'itens apagados')}. Não feche esta tela.`
            : 'Não feche esta tela.'}
        </p>
      </div>
    );
  }
  return <Context value={start}>{children}</Context>;
}

export function useErasure() {
  const start = use(Context);
  if (!start) throw new Error('useErasure precisa estar dentro de ErasureProvider');
  return start;
}
