import { colorLabels, consistencyLabels, describe, milkLabels } from '../events/describe';
import type { BabyEvent } from '../events/event';
import { sideTotals } from '../feeding/nursing';
import { asleepTime } from '../sleep/sleep';
import { MINUTE, toLocal } from '../time/clock';
import type { ExportSource } from './backup';

/**
 * Texto que começa como fórmula seria executado pela planilha. O apóstrofo o transforma em texto.
 * https://owasp.org/www-community/attacks/CSV_Injection
 */
const neutral = (text: string) => (/^[\s]*[=+\-@\t\r]/.test(text) ? `'${text}` : text);
const cell = (value: string | number | null) => {
  const text = value === null ? '' : typeof value === 'number' ? String(value) : neutral(value);
  return /[";\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const HEADER = [
  'Criança',
  'Registro',
  'Início',
  'Fim',
  'Duração (min)',
  'Peito esquerdo (min)',
  'Peito direito (min)',
  'Quantidade (ml)',
  'Leite',
  'Cor',
  'Consistência',
  'Observação',
  'Registrado por',
];

const minutes = (ms: number) => Math.round(ms / MINUTE);

function columns(event: BabyEvent): (string | number | null)[] {
  switch (event.type) {
    case 'sleep':
      return [minutes(asleepTime(event)), null, null, null, null, null, null];
    case 'nursing': {
      const { left, right, total } = sideTotals(event.data.segments);
      return [minutes(total), minutes(left), minutes(right), null, null, null, null];
    }
    case 'bottle':
      return [null, null, null, event.data.amountMl, milkLabels[event.data.milk], null, null];
    case 'diaper': {
      const { color, consistency } = event.data;
      return [
        null,
        null,
        null,
        null,
        null,
        color && colorLabels[color],
        consistency && consistencyLabels[consistency],
      ];
    }
  }
}

/** Ponto e vírgula e marca UTF-8: abre certo no Excel em português. */
export function toCsv({ timeZone, children, authorOf }: ExportSource): string {
  const local = (at: number) => toLocal(at, timeZone).replace('T', ' ');
  const rows = children.flatMap(({ details, events }) =>
    events.map((event) => [
      details.name,
      describe(event, timeZone).title,
      local(event.startAt),
      event.endAt === null ? null : local(event.endAt),
      ...columns(event),
      event.note,
      authorOf(event.createdBy),
    ]),
  );
  return `\uFEFF${[HEADER, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`;
}
