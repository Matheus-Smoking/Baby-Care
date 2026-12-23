import type { ReactNode } from 'react';
import { Card } from './card';

interface ChartFrameProps {
  title: string;
  /** De onde vêm os números e quantos dias têm registro. */
  coverage: string;
  children: ReactNode;
  columns: readonly string[];
  rows: readonly { key: string; cells: readonly string[] }[];
}

/** Moldura de todo gráfico: título, cobertura e os mesmos números em tabela. */
export function ChartFrame({ title, coverage, children, columns, rows }: ChartFrameProps) {
  return (
    <Card>
      <h3 className="font-semibold">{title}</h3>
      <p className="mb-3 text-sm text-muted">{coverage}</p>
      {children}
      <details className="mt-3">
        <summary className="flex min-h-12 cursor-pointer items-center text-accent underline underline-offset-4">
          Ver em tabela
        </summary>
        <table className="w-full text-left text-sm tabular-nums">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr>
              {columns.map((name) => (
                <th key={name} scope="col" className="py-2 pr-2 font-semibold">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(({ key, cells }) => (
              <tr key={key}>
                {cells.map((cell, i) => (
                  <td key={columns[i]} className="py-2 pr-2">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}
