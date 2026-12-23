import type { ReactNode } from 'react';

/**
 * Fonte de uma informação de saúde. Abre fora do aplicativo. A área de toque tem 48 px:
 * deixe-a no fim do bloco, dentro de `Sources`, e não no meio de uma frase.
 */
export function SourceLink({ name, url }: { name: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-12 min-w-12 items-center text-accent underline underline-offset-4"
    >
      {name}
    </a>
  );
}

export function Sources({ children }: { children: ReactNode }) {
  return (
    <span className="flex flex-wrap items-center gap-x-4">
      <span>Fonte:</span>
      {children}
    </span>
  );
}
