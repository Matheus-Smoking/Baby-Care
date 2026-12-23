import { useState, type PointerEvent } from 'react';
import { formatNumber } from '@/domain/events/describe';
import { TABLE_MONTHS, valueAt, type GrowthPoint } from '@/domain/growth/growth';
import type { Lms } from '@/domain/growth/who-lms';
import { fullDate } from '@/domain/time/period';

/** Perto da largura real no celular, para o texto não encolher. */
const WIDTH = 290;
const HEIGHT = 230;
const PAD = { left: 34, right: 24, top: 10, bottom: 26 };
const CURVES = [
  { name: '3', z: -1.881 },
  { name: '15', z: -1.036 },
  { name: '50', z: 0 },
  { name: '85', z: 1.036 },
  { name: '97', z: 1.881 },
];

/** Intervalo "redondo" para poucas linhas de grade. */
const stepFor = (range: number) => [0.5, 1, 2, 5, 10, 20].find((s) => range / s <= 6) ?? 50;

interface GrowthChartProps {
  label: string;
  points: readonly (GrowthPoint & { months: number })[];
  rows: readonly Lms[] | null;
  unit: string;
}

export function GrowthChart({ label, points, rows, unit }: GrowthChartProps) {
  const [picked, setPicked] = useState<number | null>(null);
  const oldest = Math.max(...points.map((p) => p.months));
  const months = Math.max(6, Math.ceil(oldest / 3 + 0.5) * 3);
  const shown = rows?.slice(0, Math.min(months, TABLE_MONTHS) + 1) ?? [];
  const values = [
    ...points.map((p) => p.value),
    ...shown.flatMap((lms) => [valueAt(-1.881, lms), valueAt(1.881, lms)]),
  ];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const step = stepFor(max - min);
  const low = Math.max(0, Math.floor(min / step) * step - (max === min ? step : 0));
  const high = Math.ceil(max / step) * step + (max === min ? step : 0);
  const x = (month: number) => PAD.left + (month / months) * (WIDTH - PAD.left - PAD.right);
  const y = (value: number) =>
    HEIGHT - PAD.bottom - ((value - low) / (high - low)) * (HEIGHT - PAD.top - PAD.bottom);
  const path = (list: readonly (readonly [number, number])[]) =>
    list.map(([m, v], i) => `${i ? 'L' : 'M'}${x(m).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const grid = Array.from(
    { length: Math.round((high - low) / step) + 1 },
    (_, i) => low + i * step,
  );
  const every = months > 12 ? 6 : 3;
  const ticks = Array.from({ length: Math.floor(months / every) + 1 }, (_, i) => i * every);
  const point = picked === null ? undefined : points[picked];

  const pick = ({ currentTarget, clientX }: PointerEvent<SVGSVGElement>) => {
    const { left, width } = currentTarget.getBoundingClientRect();
    const at = ((clientX - left) / width) * WIDTH;
    let nearest = 0;
    points.forEach((p, i) => {
      const best = points[nearest];
      if (best && Math.abs(x(p.months) - at) < Math.abs(x(best.months) - at)) nearest = i;
    });
    setPicked(nearest);
  };

  return (
    <div>
      <p aria-hidden className="min-h-6 text-sm tabular-nums">
        {point ? (
          <>
            <strong>
              {formatNumber(point.value)} {unit}
            </strong>{' '}
            <span className="text-muted">em {fullDate(point.date)}</span>
          </>
        ) : (
          <span className="text-muted">Toque no gráfico para ver cada medida.</span>
        )}
      </p>
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="mt-2 w-full touch-pan-y"
        onPointerDown={pick}
        onPointerMove={pick}
        onPointerLeave={() => setPicked(null)}
      >
        {grid.map((value) => (
          <g key={value}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(value)}
              y2={y(value)}
              className="stroke-line"
            />
            <text
              x={PAD.left - 6}
              y={y(value) + 4}
              textAnchor="end"
              className="fill-muted text-[12px]"
            >
              {formatNumber(value)}
            </text>
          </g>
        ))}
        {ticks.map((month) => (
          <text
            key={month}
            x={x(month)}
            y={HEIGHT - 6}
            textAnchor="middle"
            className="fill-muted text-[12px]"
          >
            {month}
          </text>
        ))}
        {shown.length > 0 &&
          CURVES.map(({ name, z }) => {
            const line = shown.map((lms, month) => [month, valueAt(z, lms)] as const);
            const end = line.at(-1);
            return (
              <g key={name}>
                <path
                  d={path(line)}
                  fill="none"
                  strokeWidth={z === 0 ? 2 : 1}
                  className="stroke-muted"
                />
                {end && (
                  <text x={x(end[0]) + 5} y={y(end[1]) + 4} className="fill-muted text-[12px]">
                    {name}
                  </text>
                )}
              </g>
            );
          })}
        <path
          d={path(points.map((p) => [p.months, p.value]))}
          fill="none"
          strokeWidth={2}
          className="stroke-growth"
        />
        {points.map((p, i) => (
          <circle
            key={p.id}
            cx={x(p.months)}
            cy={y(p.value)}
            r={picked === i ? 6 : 4.5}
            strokeWidth={2}
            className="fill-growth stroke-raised"
          />
        ))}
      </svg>
      <p className="text-sm text-muted">Idade em meses.</p>
    </div>
  );
}
