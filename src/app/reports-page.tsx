import { useSearchParams } from 'react-router';
import { REPORT_DAYS } from '@/domain/reports/report';
import { ReportsScreen } from '@/features/reports/reports-screen';
import type { ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { useReports } from './use-reports';

/** Duração escolhida, guardada no endereço. */
export function useReportDays() {
  const [params, setParams] = useSearchParams();
  const length = REPORT_DAYS.find((days) => String(days) === params.get('dias')) ?? 7;
  return [length, (next: number) => setParams({ dias: String(next) }, { replace: true })] as const;
}

export default function ReportsPage({ scope, today, records }: ChildPageProps) {
  const [length, setLength] = useReportDays();
  const { older, live, reports } = useReports(scope, today, records, length);
  return (
    <PageState data={older}>
      {({ unreadable }) => (
        <PageState data={live}>
          {(list) => (
            <>
              <Unreadable count={unreadable + list.unreadable} />
              {reports && <ReportsScreen {...reports} length={length} onLength={setLength} />}
            </>
          )}
        </PageState>
      )}
    </PageState>
  );
}
