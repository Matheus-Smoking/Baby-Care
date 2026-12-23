import type { NursingSegment, OpenSegment, Side } from '../events/event';
import { MINUTE, type Interval } from '../time/clock';

export const otherSide = (side: Side): Side => (side === 'left' ? 'right' : 'left');

const close = (segments: readonly OpenSegment[], now: number): NursingSegment[] =>
  segments
    .map((s) => ({ ...s, endAt: s.endAt ?? Math.max(now, s.startAt) }))
    .filter((s) => s.endAt > s.startAt);

export const activeSide = (segments: readonly OpenSegment[]): Side | null =>
  segments.find((s) => s.endAt === null)?.side ?? null;

/** Começa ou troca de lado. Tocar no lado que já está contando não muda nada. */
export function nurseOn(segments: readonly OpenSegment[], side: Side, now: number): OpenSegment[] {
  if (activeSide(segments) === side) return [...segments];
  return [...close(segments, now), { side, startAt: now, endAt: null }];
}

export const pauseNursing = (segments: readonly OpenSegment[], now: number): OpenSegment[] =>
  close(segments, now);

export function sideTotals(segments: readonly OpenSegment[], now = 0) {
  const totals = { left: 0, right: 0, total: 0 };
  for (const s of close(segments, now)) {
    totals[s.side] += s.endAt - s.startAt;
    totals.total += s.endAt - s.startAt;
  }
  return totals;
}

/** Limites do registro a partir dos trechos; `null` se nada foi contado. */
export function finishNursing(
  segments: readonly OpenSegment[],
  now: number,
): (Interval & { data: { segments: NursingSegment[] } }) | null {
  const closed = close(segments, now);
  const first = closed[0];
  const last = closed.at(-1);
  if (!first || !last) return null;
  return { startAt: first.startAt, endAt: last.endAt, data: { segments: closed } };
}

/** Lado oposto ao último usado. */
export const suggestedSide = (last: readonly NursingSegment[] | undefined): Side | null => {
  const side = last?.at(-1)?.side;
  return side ? otherSide(side) : null;
};

/** Mamada esquecida ligada, e não avaliação da duração. */
export const isUnusuallyLongNursing = (total: number) => total > 90 * MINUTE;

// ---- Edição: a pessoa ajusta minutos por trecho; as pausas entre eles são mantidas

export interface SegmentRow {
  key: string;
  side: Side;
  minutes: number;
  /** Duração exata original, preservada enquanto os minutos não mudarem. */
  exact: number | null;
  /** Pausa antes deste trecho. */
  gap: number;
}

const shown = (ms: number) => Math.max(1, Math.round(ms / MINUTE));

export const toRows = (segments: readonly NursingSegment[]): SegmentRow[] =>
  segments.map((s, index) => ({
    key: String(index),
    side: s.side,
    minutes: shown(s.endAt - s.startAt),
    exact: s.endAt - s.startAt,
    gap: Math.max(0, s.startAt - (segments[index - 1]?.endAt ?? s.startAt)),
  }));

export function fromRows(startAt: number, rows: readonly SegmentRow[]): NursingSegment[] {
  let cursor = startAt;
  return rows.map(({ side, minutes, exact, gap }, index) => {
    const from = index === 0 ? cursor : cursor + gap;
    const length = exact !== null && shown(exact) === minutes ? exact : minutes * MINUTE;
    cursor = from + length;
    return { side, startAt: from, endAt: cursor };
  });
}
