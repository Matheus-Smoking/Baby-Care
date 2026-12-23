import type { BabyEvent } from '../events/event';
import { HOUR } from '../time/clock';

/** Acima disso, conta como outra sessão, e não como intervalo. Escolha nossa. */
const SESSION_GAP = 2 * HOUR;

export interface ContractionRow {
  event: BabyEvent<'contraction'>;
  duration: number;
  /** Do início da anterior ao início desta. `null` na primeira da sessão. */
  interval: number | null;
}

/** Da mais recente para a mais antiga. */
export function contractionRows(events: readonly BabyEvent<'contraction'>[]): ContractionRow[] {
  const sorted = [...events].sort((a, b) => a.startAt - b.startAt);
  return sorted
    .map((event, i) => {
      const before = sorted[i - 1];
      const interval = before ? event.startAt - before.startAt : null;
      return {
        event,
        duration: event.endAt - event.startAt,
        interval: interval !== null && interval <= SESSION_GAP ? interval : null,
      };
    })
    .reverse();
}
