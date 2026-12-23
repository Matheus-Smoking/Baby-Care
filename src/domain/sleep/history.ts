import type { BabyEvent, SleepKind } from '../events/event';
import { DAY, HOUR, MINUTE, minuteOfDay, type Interval } from '../time/clock';

/** Intervalo menor que este é o mesmo sono interrompido, e não uma janela acordado. */
const SAME_SLEEP = 15 * MINUTE;
const HALF_LIFE = 4 * DAY;

export interface Block extends Interval {
  kind: SleepKind;
  /** Minuto do relógio em que começou, no fuso da família. */
  startMinute: number;
}

/** Sonos em ordem, unindo os sobrepostos e os quase contínuos. */
export function toBlocks(sleeps: readonly BabyEvent<'sleep'>[], timeZone: string): Block[] {
  const blocks: Block[] = [];
  for (const { startAt, endAt, data } of [...sleeps].sort((a, b) => a.startAt - b.startAt)) {
    const last = blocks.at(-1);
    if (last && startAt - last.endAt < SAME_SLEEP) {
      last.endAt = Math.max(last.endAt, endAt);
      if (data.kind === 'night') last.kind = 'night';
    } else {
      const startMinute = minuteOfDay(startAt, timeZone);
      blocks.push({ startAt, endAt, kind: data.kind, startMinute });
    }
  }
  return blocks;
}

export type Position = 'first' | 'middle' | 'last';

export interface AwakeWindow {
  from: Block;
  to: Block;
  length: number;
  position: Position;
}

/**
 * Tempo acordado entre sonos seguidos. Fora: despertar no meio da noite e intervalo longo
 * demais (`limit`), que quase sempre é sono não registrado.
 */
export function awakeWindows(blocks: readonly Block[], limit: number): AwakeWindow[] {
  return blocks.slice(1).flatMap((to, i) => {
    const from = blocks[i];
    if (!from || (from.kind === 'night' && to.kind === 'night')) return [];
    const length = to.startAt - from.endAt;
    if (length > limit) return [];
    const position = to.kind === 'night' ? 'last' : from.kind === 'night' ? 'first' : 'middle';
    return [{ from, to, length, position }];
  });
}

export interface DayPattern {
  /** Quando a noite que fecha o dia terminou: só depois disso o dia é conhecido. */
  knownAt: number;
  naps: number;
}

/** Sonecas entre uma noite e a seguinte. Dia com lacuna no registro fica de fora. */
export function dayPatterns(blocks: readonly Block[], limit: number): DayPattern[] {
  const days: DayPattern[] = [];
  let naps: number | null = null;
  let previous: Block | null = null;
  for (const block of blocks) {
    if (previous && block.startAt - previous.endAt > limit) naps = null;
    if (block.kind === 'night') {
      const interrupted = previous?.kind === 'night' && block.startAt - previous.endAt < 5 * HOUR;
      if (naps !== null && !interrupted) days.push({ knownAt: block.endAt, naps });
      naps = 0;
    } else if (naps !== null) naps += 1;
    previous = block;
  }
  return days;
}

export interface Sample {
  value: number;
  /** Quando aconteceu: o recente pesa mais. */
  at: number;
}

/** Quantil ponderado pela recência, com meia-vida de 4 dias. */
export function recentQuantile(samples: readonly Sample[], now: number, q = 0.5): number | null {
  const sorted = samples
    .map(({ value, at }) => ({ value, weight: 2 ** (-Math.max(0, now - at) / HALF_LIFE) }))
    .sort((a, b) => a.value - b.value);
  const target = q * sorted.reduce((sum, s) => sum + s.weight, 0);
  let seen = 0;
  for (const { value, weight } of sorted) {
    seen += weight;
    if (seen >= target) return value;
  }
  return sorted.at(-1)?.value ?? null;
}
