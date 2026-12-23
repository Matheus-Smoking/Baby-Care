import { useCallback, useMemo } from 'react';
import { observeHistory, type EventList, type Place } from '@/data/record-repository';
import { compareReports, type ReportDays } from '@/domain/reports/report';
import { addDays, type CivilDate } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import type { Records } from './home-area';
import { useObserved, type Subscribe } from './use-observed';

/** Mesmo recorte da tela inicial: os últimos dias ao vivo e os anteriores uma vez por dia. */
export function useReports(
  { familyId, childId, timeZone }: Place & { timeZone: string },
  today: CivilDate,
  { events: live }: Records,
  length: ReportDays,
) {
  const recent = startOfDay(addDays(today, -2), timeZone);
  const oldest = startOfDay(addDays(today, -2 * length - 2), timeZone);
  const older = useObserved(
    useCallback<Subscribe<EventList>>(
      (next, fail) =>
        observeHistory({ familyId, childId }, oldest, recent, `relatorio-${length}`, next, fail),
      [familyId, childId, oldest, recent, length],
    ),
  );
  const past = older.status === 'ready' ? older.value.events : null;
  const latest = live.status === 'ready' ? live.value.events : null;
  const events = useMemo(() => past && latest && [...past, ...latest], [past, latest]);
  const reports = useMemo(
    () => events && compareReports(events, today, length, timeZone),
    [events, today, length, timeZone],
  );
  return { older, live, events, reports };
}
