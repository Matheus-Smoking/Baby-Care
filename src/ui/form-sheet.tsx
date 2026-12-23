import { useCallback, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useBlocker } from 'react-router';
import { Button } from './button';
import { Sheet } from './dialog';

export type Submission =
  | { ok: false }
  /** Com aviso, grava só se a pessoa confirmar. */
  | { ok: true; warning?: string | null | undefined; save: () => void };

interface FormSheetProps {
  title: string;
  submitLabel?: string;
  /** Há algo preenchido que se perderia ao sair. */
  dirty: boolean;
  onSubmit: () => Submission;
  onDelete?: (() => void) | undefined;
  deleteLabel?: string | undefined;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Formulário em painel aberto por uma rota: o botão voltar do aparelho o fecha.
 * Cuida de envio duplo, avisos e saída com alterações.
 */
export function FormSheet({
  title,
  submitLabel = 'Salvar',
  dirty,
  onSubmit,
  onDelete,
  deleteLabel = 'Excluir',
  onClose,
  children,
}: FormSheetProps) {
  const finished = useRef(false);
  const [warning, setWarning] = useState<string | null>(null);
  const blocker = useBlocker(useCallback(() => dirty && !finished.current, [dirty]));

  const finish = (action: () => void) => {
    if (finished.current) return;
    finished.current = true;
    action();
    onClose();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = onSubmit();
    const next = result.ok ? (result.warning ?? null) : null;
    if (result.ok && (next === null || next === warning)) finish(result.save);
    else setWarning(next);
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={title}>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {children}
        {warning && (
          <p role="alert" className="rounded-2xl bg-sunken px-4 py-3">
            {warning}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Button type="submit">{warning ? 'Salvar mesmo assim' : submitLabel}</Button>
          {onDelete && (
            <Button variant="ghost" className="text-danger" onClick={() => finish(onDelete)}>
              {deleteLabel}
            </Button>
          )}
        </div>
      </form>
      <Sheet
        open={blocker.state === 'blocked'}
        onOpenChange={(open) => !open && blocker.reset?.()}
        title="Sair sem salvar?"
        description="O que você preencheu será perdido."
      >
        <div className="flex flex-col gap-2">
          <Button onClick={() => blocker.reset?.()}>Continuar editando</Button>
          <Button variant="secondary" onClick={() => blocker.proceed?.()}>
            Sair sem salvar
          </Button>
        </div>
      </Sheet>
    </Sheet>
  );
}
