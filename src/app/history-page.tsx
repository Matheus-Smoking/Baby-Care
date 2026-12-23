import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router';
import { observePeriod, type EventList } from '@/data/record-repository';
import { eventTypes } from '@/domain/events/describe';
import { addDays, civilDateAt, isCivilDate } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import { periodOf, type PeriodKind } from '@/domain/time/period';
import { HistoryScreen, type HistoryFilters } from '@/features/history/history-screen';
import { useSheets, type ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { RecordSheets } from './record-sheets';
import { useMinute } from './use-now';
import { useObserved, type Subscribe } from './use-observed';

/** Uma semana cheia cabe em uma página; um mês, em cerca de três. */
const PAGE = 300;
const kinds: Record<string, PeriodKind> = { dia: 'day', semana: 'week', mes: 'month' };
const kindNames = { day: 'dia', week: 'semana', month: 'mes' };

export default function HistoryPage(props: ChildPageProps) {
  const { scope, today, editable, records, authorOf } = props;
  const { familyId, childId, timeZone } = scope;
  const now = useMinute();
  const [params, setParams] = useSearchParams();
  const typed = params.get('data');
  const filters: HistoryFilters = {
    kind: kinds[params.get('ver') ?? ''] ?? 'day',
    date: typed && isCivilDate(typed) && typed <= today ? typed : today,
    types: eventTypes.filter((type) => params.get('tipos')?.split(',').includes(type)),
  };
  const period = periodOf(filters.kind, filters.date);
  // Um registro dura até 48 horas: o que atravessa a borda do período também precisa vir.
  const since = startOfDay(addDays(period.first, -2), timeZone);
  const until = startOfDay(addDays(period.last, 1), timeZone);
  const [more, setMore] = useState({ since, pages: 1 });
  const pages = more.since === since ? more.pages : 1;
  const data = useObserved(
    useCallback<Subscribe<EventList & { complete: boolean }>>(
      (next, fail) => observePeriod({ familyId, childId }, since, until, pages * PAGE, next, fail),
      [familyId, childId, since, until, pages],
    ),
  );
  const list = data.status === 'ready' ? data.value : null;
  const oldest = list?.events.at(-1);
  const { sheets, edits } = useSheets(props, '/historico', list?.events ?? []);

  const change = (part: Partial<HistoryFilters>) => {
    const { kind, date, types } = { ...filters, ...part };
    setParams(
      {
        ver: kindNames[kind],
        data: date,
        ...(types.length > 0 ? { tipos: types.join(',') } : {}),
      },
      { replace: true, preventScrollReset: true },
    );
  };
  return (
    <>
      <HistoryScreen
        filters={filters}
        period={period}
        today={today}
        now={now}
        timeZone={timeZone}
        onFilters={change}
        events={list?.events ?? null}
        status={
          <PageState data={data}>{({ unreadable }) => <Unreadable count={unreadable} />}</PageState>
        }
        sleepTimer={records.timers.status === 'ready' ? records.timers.value.sleep : null}
        loadedSince={
          // O dia do último registro lido pode estar pela metade, e o seguinte ter sono dele.
          list && !list.complete && oldest
            ? addDays(civilDateAt(oldest.startAt, timeZone), 3)
            : null
        }
        onMore={() => setMore({ since, pages: pages + 1 })}
        authorOf={authorOf}
        onOpen={edits}
      />
      {list && <RecordSheets {...sheets} editable={editable} />}
    </>
  );
}
