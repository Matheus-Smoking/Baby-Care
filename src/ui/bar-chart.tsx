import { useState, type PointerEvent } from 'react';
import { cx, toneFill, type Tone } from './tone';

export interface Bar {
  key: string;
  label: string;
  /** `null`: sem registro. Fica um vão marcado, e não uma barra zero. */
  value: number | null;
  text: string;
}

interface BarChartProps {
  /** Resumo lido no lugar do desenho. */
  label: string;
  bars: readonly Bar[];
  tone: Tone;
  /** Valor do topo da escala e como escrevê-lo. */
  top: number;
  format: (value: number) => string;
}

export function BarChart({ label, bars, tone, top, format }: BarChartProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const bar = picked === null ? undefined : bars[picked];
  // O alvo é a coluna inteira, bem maior que a barra.
  const pick = ({ currentTarget, clientX }: PointerEvent<HTMLElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    const index = Math.floor(((clientX - left) / width) * bars.length);
    setPicked(Math.min(bars.length - 1, Math.max(0, index)));
  };
  return (
    <div>
      <p aria-hidden className="min-h-6 text-sm tabular-nums">
        {bar ? (
          <>
            <strong>{bar.text}</strong> <span className="text-muted">em {bar.label}</span>
          </>
        ) : (
          <span className="text-muted">Toque em uma barra para ver o dia.</span>
        )}
      </p>
      <div role="img" aria-label={label} className="mt-2 grid grid-cols-[auto_1fr] gap-x-2">
        <div
          aria-hidden
          className="flex h-36 flex-col justify-between text-right text-sm leading-none text-muted tabular-nums"
        >
          <span>{format(top)}</span>
          <span>{format(top / 2)}</span>
          <span>0</span>
        </div>
        <div
          aria-hidden
          className="relative flex h-36 border-b border-line"
          onPointerDown={pick}
          onPointerMove={pick}
          onPointerLeave={() => setPicked(null)}
        >
          <span className="absolute inset-x-0 top-0 border-t border-line" />
          <span className="absolute inset-x-0 top-1/2 border-t border-line" />
          {bars.map(({ key, value }, i) => (
            <span
              key={key}
              className={cx(
                'relative flex flex-1 items-end justify-center px-px',
                picked === i && 'bg-sunken',
              )}
            >
              {value === null ? (
                <span className="w-full max-w-6 border-b-2 border-dotted border-muted" />
              ) : (
                <span
                  className={cx('w-full max-w-6 rounded-t', toneFill[tone])}
                  style={{ height: `${Math.min(100, (value / top) * 100)}%` }}
                />
              )}
            </span>
          ))}
        </div>
        <span />
        <div aria-hidden className="mt-1 flex justify-between text-sm text-muted tabular-nums">
          <span>{bars[0]?.label}</span>
          <span>{bars.at(-1)?.label}</span>
        </div>
      </div>
    </div>
  );
}
