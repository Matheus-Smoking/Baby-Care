import type { ReactNode } from 'react';
import { cx, toneText, type Tone } from './tone';

interface TimelineItemProps {
  icon: ReactNode;
  tone: Tone;
  title: string;
  time: string;
  detail?: string;
  estimate?: boolean;
}

export function TimelineItem({ icon, tone, title, time, detail, estimate }: TimelineItemProps) {
  return (
    <li className="flex items-center gap-4 py-3">
      <span
        aria-hidden
        className={cx(
          'grid size-12 shrink-0 place-items-center rounded-full',
          toneText[tone],
          estimate ? 'border-2 border-dashed border-current' : 'bg-sunken',
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        {detail && <p className="text-sm text-muted">{detail}</p>}
      </div>
      <p className="text-right tabular-nums">
        {time}
        {estimate && <span className="block text-sm text-muted">estimativa</span>}
      </p>
    </li>
  );
}
