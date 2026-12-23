import type { ReactNode } from 'react';
import { plural } from '@/domain/events/describe';
import { ErrorState, Skeleton } from '@/ui/states';
import type { Observed } from './use-observed';

interface PageStateProps<T> {
  data: Observed<T>;
  children: (value: T) => ReactNode;
}

/** Carregando, erro com nova tentativa ou o conteúdo. */
export function PageState<T>({ data, children }: PageStateProps<T>) {
  if (data.status === 'loading') return <Skeleton label="Abrindo os registros" />;
  if (data.status === 'error') {
    return (
      <ErrorState title="Não foi possível carregar os registros" onRetry={data.retry}>
        Confira a internet e tente de novo.
      </ErrorState>
    );
  }
  return children(data.value);
}

export function Unreadable({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p role="alert" className="mx-auto mb-4 max-w-md rounded-2xl bg-sunken px-4 py-3">
      {plural(count, 'registro não pôde ser lido', 'registros não puderam ser lidos')} e não entra
      nas contas. Atualize o aplicativo.
    </p>
  );
}
