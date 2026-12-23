import { cx, toneFill, type Tone } from './tone';

interface DayStripProps {
  label: string;
  /** Minutos do relógio, de 0 a 1440. */
  spans: readonly { start: number; end: number; tone: Tone }[];
  marks: readonly { at: number; tone: Tone }[];
}

const place = (minute: number) => `${(minute / 1440) * 100}%`;

/** O dia em uma linha: trechos em cima, registros pontuais embaixo. */
export function DayStrip({ label, spans, marks }: DayStripProps) {
  return (
    <div role="img" aria-label={label}>
      <div className="relative h-4 overflow-hidden rounded-full bg-sunken">
        {spans.map(({ start, end, tone }) => (
          <span
            key={start}
            className={cx('absolute inset-y-0 min-w-0.5', toneFill[tone])}
            style={{ left: place(start), width: place(Math.max(0, end - start)) }}
          />
        ))}
      </div>
      <div className="relative mt-1 h-2">
        {marks.map(({ at, tone }, i) => (
          <span
            key={i}
            className={cx('absolute size-2 -translate-x-1/2 rounded-full', toneFill[tone])}
            style={{ left: place(at) }}
          />
        ))}
      </div>
      <div aria-hidden className="flex justify-between text-sm text-muted tabular-nums">
        {['0h', '6h', '12h', '18h', '24h'].map((hour) => (
          <span key={hour}>{hour}</span>
        ))}
      </div>
    </div>
  );
}
