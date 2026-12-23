import { sideTotals } from '../feeding/nursing';
import { asleepTime } from '../sleep/sleep';
import { formatDuration, formatTime } from '../time/clock';
import type { BabyEvent, Consistency, Milk, PoopColor, Side, SleepKind } from './event';

export const kindLabels: Record<SleepKind, string> = { nap: 'Soneca', night: 'Sono da noite' };
export const sideLabels: Record<Side, string> = { left: 'Esquerdo', right: 'Direito' };
export const milkLabels: Record<Milk, string> = {
  breast: 'Leite materno',
  formula: 'Fórmula',
  mixed: 'Misto',
  other: 'Outro',
};
export const colorLabels: Record<PoopColor, string> = {
  yellow: 'Amarelo',
  green: 'Verde',
  brown: 'Marrom',
  black: 'Preto',
  red: 'Vermelho',
  white: 'Branco ou cinza',
};
export const consistencyLabels: Record<Consistency, string> = {
  liquid: 'Líquido',
  soft: 'Pastoso',
  firm: 'Firme',
};

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const list = (...parts: (string | false | null)[]) => parts.filter(Boolean).join(' · ');

/** Único texto de cada registro, igual em todas as telas. */
export function describe(event: BabyEvent, timeZone: string) {
  const start = formatTime(event.startAt, timeZone);
  switch (event.type) {
    case 'sleep': {
      const wakings = Object.keys(event.data.wakings).length;
      return {
        title: kindLabels[event.data.kind],
        time: `${start} às ${formatTime(event.endAt, timeZone)}`,
        detail: list(
          formatDuration(asleepTime(event)),
          wakings > 0 && plural(wakings, 'despertar', 'despertares'),
          event.note,
        ),
      };
    }
    case 'nursing': {
      const { left, right, total } = sideTotals(event.data.segments);
      return {
        title: 'Peito',
        time: start,
        detail: list(
          formatDuration(total),
          left > 0 && `esquerdo ${formatDuration(left)}`,
          right > 0 && `direito ${formatDuration(right)}`,
          event.note,
        ),
      };
    }
    case 'bottle':
      return {
        title: 'Mamadeira',
        time: start,
        detail: list(`${event.data.amountMl} ml`, milkLabels[event.data.milk], event.note),
      };
    case 'diaper': {
      const { pee, poop, color, consistency } = event.data;
      return {
        title: pee && poop ? 'Xixi e cocô' : pee ? 'Xixi' : 'Cocô',
        time: start,
        detail: list(
          color && colorLabels[color],
          consistency && consistencyLabels[consistency],
          event.note,
        ),
      };
    }
  }
}
