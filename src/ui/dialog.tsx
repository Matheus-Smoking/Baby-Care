import * as Radix from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Button, IconButton } from './button';

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}

/** Painel inferior no celular; diálogo centralizado em telas largas. */
export function Sheet({ open, onOpenChange, title, description, children }: SheetProps) {
  // Sem um Trigger do Radix, ele não sabe para onde devolver o foco ao fechar.
  const opener = useRef<Element | null>(null);
  return (
    <Radix.Root open={open} onOpenChange={onOpenChange}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-40 animate-fade bg-black/50" />
        <Radix.Content
          onOpenAutoFocus={() => {
            opener.current = document.activeElement;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (opener.current instanceof HTMLElement) opener.current.focus();
          }}
          {...(description ? {} : { 'aria-describedby': undefined })}
          className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] animate-sheet overflow-y-auto rounded-t-3xl bg-raised p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:inset-0 md:m-auto md:h-fit md:max-w-md md:rounded-3xl"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <Radix.Title className="text-xl font-semibold">{title}</Radix.Title>
            <Radix.Close asChild>
              <IconButton label="Fechar" icon={<X aria-hidden />} variant="ghost" />
            </Radix.Close>
          </div>
          {description && (
            <Radix.Description className="mb-5 text-muted">{description}</Radix.Description>
          )}
          {children}
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  );
}

interface ConfirmDialogProps extends Omit<SheetProps, 'children' | 'description'> {
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export function ConfirmDialog({ confirmLabel, onConfirm, ...sheet }: ConfirmDialogProps) {
  return (
    <Sheet {...sheet}>
      <div className="flex flex-col gap-2">
        <Button
          variant="danger"
          onClick={() => {
            onConfirm();
            sheet.onOpenChange(false);
          }}
        >
          {confirmLabel}
        </Button>
        <Button variant="secondary" onClick={() => sheet.onOpenChange(false)}>
          Cancelar
        </Button>
      </div>
    </Sheet>
  );
}
