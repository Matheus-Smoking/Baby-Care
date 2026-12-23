import { useCallback } from 'react';
import { useToast } from '@/ui/toast';

export interface SaveFeedback {
  message?: string;
  undo?: () => void;
  /** Motivo provável da recusa, quando não for o genérico. */
  refused?: string;
}

/** Gravação recusada pelo servidor é desfeita na tela pelo Firestore; aqui avisamos o motivo. */
export function useSave() {
  const toast = useToast();
  return useCallback(
    (write: Promise<void>, { message, undo, refused }: SaveFeedback = {}) => {
      if (message)
        toast({ message, ...(undo ? { action: { label: 'Desfazer', onClick: undo } } : {}) });
      write.catch(() =>
        toast({
          message: refused ?? 'O servidor recusou a alteração e ela foi desfeita. Tente de novo.',
        }),
      );
    },
    [toast],
  );
}
export type Save = ReturnType<typeof useSave>;
