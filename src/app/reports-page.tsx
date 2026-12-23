import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { observeHistory, type EventList } from '@/data/record-repository';
import { compareReports, REPORT_DAYS } from '@/domain/reports/report';
import { addDays } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import { ReportsScreen } from '@/features/reports/reports-screen';
import type { ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { useObserved, type Subscribe } from './use-observed';

export default function ReportsPage({ scope, today, records }: ChildPageProps) {
  const { familyId, childId, timeZone } = scope;
  const [params, setParams] = useSearchParams();
  const length = REPORT_DAYS.find((days) => String(days) === params.get('dias')) ?? 7;
  // Mesmo recorte da tela inicial: os últimos dias ao vivo e os anteriores uma vez por dia.
  const recent = startOfDay(addDays(today, -2), timeZone);
  const oldest = startOfDay(addDays(today, -2 * length - 2), timeZone);
  const older = useObserved(
    useCallback<Subscribe<EventList>>(
      (next, fail) =>
        observeHistory({ familyId, childId }, oldest, recent, `relatorio-${length}`, next, fail),
      [familyId, childId, oldest, recent, length],
    ),
  );
  const { events: live } = records;
  const past = older.status === 'ready' ? older.value.events : null;
  const latest = live.status === 'ready' ? live.value.events : null;
  const reports = useMemo(
    () => past && latest && compareReports([...past, ...latest], today, length, timeZone),
    [past, latest, today, length, timeZone],
  );
  return (
    <PageState data={older}>
      {({ unreadable }) => (
        <PageState data={live}>
          {(list) => (
            <>
              <Unreadable count={unreadable + list.unreadable} />
              {reports && (
                <ReportsScreen
                  {...reports}
                  length={length}
                  onLength={(next) => setParams({ dias: String(next) }, { replace: true })}
                />
              )}
            </>
          )}
        </PageState>
      )}
    </PageState>
  );
}
