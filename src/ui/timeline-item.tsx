import type { ReactNode } from 'react';
import { cx, toneText, type Tone } from './tone';

interface TimelineItemProps {
  icon: ReactNode;
  tone: Tone;
  title: string;
  time: string;
  detail?: string;
  estimate?: boolean;
  /** Torna a linha inteira um botão. */
  onClick?: (() => void) | undefined;
}

export function TimelineItem({
  icon,
  tone,
  title,
  time,
  detail,
  estimate,
  onClick,
}: TimelineItemProps) {
  const content = (
    <>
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
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {detail && <span className="block text-sm break-words text-muted">{detail}</span>}
      </span>
      <span className="text-right tabular-nums">
        {time}
        {estimate && <span className="block text-sm text-muted">estimativa</span>}
      </span>
    </>
  );
  const row = 'flex w-full items-center gap-4 py-3 text-left';
  return onClick ? (
    <li>
      <button type="button" onClick={onClick} className={cx(row, 'rounded-2xl')}>
        {content}
      </button>
    </li>
  ) : (
    <li className={row}>{content}</li>
  );
}
