import { CloudAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from './button';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ icon, title, children, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
      <span aria-hidden className="text-accent">
        {icon}
      </span>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-prose text-muted">{children}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  children: ReactNode;
  onRetry: () => void;
  retryLabel?: string;
}

export function ErrorState({ title, children, onRetry, retryLabel }: ErrorStateProps) {
  return (
    <div role="alert">
      <EmptyState
        icon={<CloudAlert size={32} />}
        title={title}
        action={<Button onClick={onRetry}>{retryLabel ?? 'Tentar de novo'}</Button>}
      >
        {children}
      </EmptyState>
    </div>
  );
}

export function Skeleton({ label = 'Carregando' }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex animate-pulse flex-col gap-3">
      <div className="h-6 w-2/3 rounded-lg bg-sunken" />
      <div className="h-24 rounded-card bg-sunken" />
    </div>
  );
}
