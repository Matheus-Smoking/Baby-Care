import {
  acceptanceLabels,
  colorLabels,
  consistencyLabels,
  describe,
  formatDose,
  milkLabels,
  siteLabels,
  symptomLabels,
} from '../events/describe';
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
  'Peso (kg)',
  'Comprimento (cm)',
  'Perímetro cefálico (cm)',
  'Temperatura (°C)',
  'Detalhes',
  'Observação',
  'Registrado por',
];

const minutes = (ms: number) => Math.round(ms / MINUTE);

const lasted = ({ startAt, endAt }: BabyEvent) =>
  endAt === null ? {} : { duration: minutes(endAt - startAt) };

type Column =
  | 'duration'
  | 'left'
  | 'right'
  | 'amount'
  | 'milk'
  | 'color'
  | 'consistency'
  | 'weight'
  | 'height'
  | 'head'
  | 'temperature'
  | 'details';
const ORDER: readonly Column[] = [
  'duration',
  'left',
  'right',
  'amount',
  'milk',
  'color',
  'consistency',
  'weight',
  'height',
  'head',
  'temperature',
  'details',
];

const decimal = (value: number | null, divisor: number) =>
  value === null ? null : (value / divisor).toString().replace('.', ',');

function values(
  event: BabyEvent,
  timeZone: string,
): Partial<Record<Column, string | number | null>> {
  switch (event.type) {
    case 'sleep':
      return { duration: minutes(asleepTime(event)) };
    case 'nursing': {
      const { left, right, total } = sideTotals(event.data.segments);
      return { duration: minutes(total), left: minutes(left), right: minutes(right) };
    }
    case 'bottle':
      return { amount: event.data.amountMl, milk: milkLabels[event.data.milk] };
    case 'diaper': {
      const { color, consistency } = event.data;
      return {
        color: color && colorLabels[color],
        consistency: consistency && consistencyLabels[consistency],
      };
    }
    case 'measurement':
      return {
        weight: decimal(event.data.weightG, 1000),
        height: decimal(event.data.heightMm, 10),
        head: decimal(event.data.headMm, 10),
      };
    case 'temperature':
      return { temperature: decimal(event.data.tenths, 10), details: siteLabels[event.data.site] };
    case 'medicine': {
      const { dose, unit, nextAt } = event.data;
      const next =
        nextAt === null ? '' : `, próximo: ${toLocal(nextAt, timeZone).replace('T', ' ')}`;
      return { details: formatDose(dose, unit) + next };
    }
    case 'solids': {
      const { foods, symptoms } = event.data;
      return {
        details: [
          ...foods.map(({ name, acceptance }) =>
            acceptance ? `${name} (${acceptanceLabels[acceptance]})` : name,
          ),
          ...symptoms.map((symptom) => `Sintoma: ${symptomLabels[symptom]}`),
        ].join(', '),
      };
    }
    case 'pumping': {
      const { leftMl, rightMl, totalMl } = event.data;
      return {
        ...lasted(event),
        amount: totalMl,
        details: [
          leftMl !== null && `esquerdo ${leftMl} ml`,
          rightMl !== null && `direito ${rightMl} ml`,
        ]
          .filter(Boolean)
          .join(', '),
      };
    }
    case 'contraction':
    case 'tummyTime':
    case 'activity':
      return lasted(event);
    case 'potty':
      return { details: describe(event, timeZone).detail.split(' · ')[0] ?? null };
  }
}

function columns(event: BabyEvent, timeZone: string) {
  const row = values(event, timeZone);
  return ORDER.map((name) => row[name] ?? null);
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
      ...columns(event, timeZone),
      event.note,
      authorOf(event.createdBy),
    ]),
  );
  return `\uFEFF${[HEADER, ...rows].map((row) => row.map(cell).join(';')).join('\r\n')}\r\n`;
}
