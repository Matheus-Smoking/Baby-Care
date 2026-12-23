import { useState } from 'react';
import { checkTimes, type TimeErrors } from '@/domain/events/event';
import { resolveLocal, toLocal } from '@/domain/time/clock';

interface Options {
  initial: { startAt: number; endAt: number | null } | null;
  timeZone: string;
  birthAt: number;
  /** O fim precisa ser informado. */
  endRequired: boolean;
}

/** Início e fim de um formulário, com a conferência dos dois. */
export function useTimes({ initial, timeZone, birthAt, endRequired }: Options) {
  const [first] = useState(() => {
    const startAt = initial?.startAt ?? Date.now();
    const endAt = initial?.endAt ?? null;
    return {
      startAt,
      endAt,
      start: toLocal(startAt, timeZone),
      end: endAt === null ? '' : toLocal(endAt, timeZone),
    };
  });
  const [start, setStart] = useState(first.start);
  const [end, setEnd] = useState(first.end);
  const [errors, setErrors] = useState<TimeErrors>({});
  return {
    start,
    setStart,
    end,
    setEnd,
    errors,
    dirty: start !== first.start || end !== first.end,
    /** `null` se houver problema, já mostrado nos campos. */
    check() {
      const startAt = resolveLocal(start, first.startAt, timeZone);
      const endAt = end ? resolveLocal(end, first.endAt ?? first.startAt, timeZone) : null;
      const found = checkTimes(end || endRequired ? { startAt, endAt } : { startAt }, {
        now: Date.now(),
        birthAt,
      });
      setErrors(found);
      return Object.keys(found).length > 0 || startAt === null ? null : { startAt, endAt };
    },
  };
}
