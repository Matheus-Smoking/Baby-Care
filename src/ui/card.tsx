import type { ReactNode } from 'react';
import { cx, toneText, type Tone } from './tone';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('rounded-card bg-raised p-5 shadow-card', className)}>{children}</div>;
}

interface StatTileProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail?: string;
  tone?: Tone;
}

export function StatTile({ icon, label, value, detail, tone = 'accent' }: StatTileProps) {
  return (
    <Card>
      <div className={cx('flex items-center gap-2 text-sm font-semibold', toneText[tone])}>
        <span aria-hidden>{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
      {detail && <p className="text-sm text-muted">{detail}</p>}
    </Card>
  );
}
