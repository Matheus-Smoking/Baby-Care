import type { ReactNode } from 'react';
import type { Tone } from './tone';

export interface RingSegment {
  /** Minutos desde a meia-noite, de 0 a 1440. Se `end` < `start`, o trecho cruza a meia-noite. */
  start: number;
  end: number;
  tone: Tone;
  /** Previsão nunca parece registro: o traço é pontilhado. */
  kind: 'record' | 'estimate';
}

const DAY = 1440;
const RADIUS = 84;

/** Trecho do círculo em frações do dia (pathLength = 1440). */
export function segmentLength({ start, end }: Pick<RingSegment, 'start' | 'end'>) {
  return end >= start ? end - start : DAY - start + end;
}

function arc({ start, end }: RingSegment) {
  const length = segmentLength({ start, end });
  const point = (minute: number) => {
    const angle = (minute / DAY) * 2 * Math.PI - Math.PI / 2;
    return `${(100 + RADIUS * Math.cos(angle)).toFixed(2)} ${(100 + RADIUS * Math.sin(angle)).toFixed(2)}`;
  };
  return `M${point(start)}A${RADIUS} ${RADIUS} 0 ${length > DAY / 2 ? 1 : 0} 1 ${point(end)}`;
}

interface DayRingProps {
  segments: readonly RingSegment[];
  /** Descrição completa para leitor de tela; o desenho não é lido. */
  label: string;
  children?: ReactNode;
}

/** Dia de 24 h: meia-noite no topo, meio-dia embaixo. */
export function DayRing({ segments, label, children }: DayRingProps) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-72">
      <svg viewBox="0 0 200 200" role="img" aria-label={label} className="size-full">
        <circle
          cx="100"
          cy="100"
          r={RADIUS}
          fill="none"
          strokeWidth="14"
          stroke="var(--surface-sunken)"
        />
        {[0, 6, 12, 18].map((hour) => (
          <circle
            key={hour}
            cx="100"
            cy="29"
            r="1.6"
            fill="var(--text-muted)"
            transform={`rotate(${hour * 15} 100 100)`}
          />
        ))}
        {segments.map((segment) => (
          <path
            key={`${segment.kind}-${segment.start}-${segment.tone}`}
            d={arc(segment)}
            fill="none"
            stroke={`var(--${segment.tone})`}
            strokeWidth={segment.kind === 'record' ? 14 : 5}
            strokeLinecap={segment.kind === 'record' ? 'butt' : 'round'}
            strokeDasharray={segment.kind === 'record' ? undefined : '0.1 9'}
          />
        ))}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-12 text-center">
        {children}
      </div>
    </div>
  );
}
