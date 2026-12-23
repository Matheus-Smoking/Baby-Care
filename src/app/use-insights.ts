import { useMemo } from 'react';
import { z } from 'zod';
import { findInsights, visibleInsights, type Insight } from '@/domain/insights/insights';
import type { CivilDate } from '@/domain/time/civil-date';
import { useStored } from './device-store';
import type { Records } from './home-area';

const dismissedSchema = z.record(z.string(), z.string());
const NONE = {};

/** Descobertas dos registros já carregados; `null` enquanto carregam. */
export function useInsights(
  { history, events }: Records,
  childId: string,
  today: CivilDate,
  timeZone: string,
) {
  const older = history.status === 'ready' ? history.value.events : null;
  const recent = events.status === 'ready' ? events.value.events : null;
  const all = useMemo(
    () => (older && recent ? findInsights([...older, ...recent], today, timeZone) : null),
    [older, recent, today, timeZone],
  );
  const [dismissed, setDismissed] = useStored(`insights:${childId}`, dismissedSchema, NONE);
  const visible: Insight[] = all ? visibleInsights(all, dismissed, today) : [];
  return {
    ready: all !== null,
    visible,
    hidden: (all?.length ?? 0) - visible.length,
    dismiss: (id: Insight['id']) => setDismissed({ ...dismissed, [id]: today }),
    restore: () => setDismissed({}),
  };
}
