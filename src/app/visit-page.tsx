import { VisitScreen } from '@/features/reports/visit-screen';
import type { ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { useType } from './record-sheets';
import { useReportDays } from './reports-page';
import { useReports } from './use-reports';

export default function VisitPage({ scope, child, today, records }: ChildPageProps) {
  const [length, setLength] = useReportDays();
  const { older, live, events, reports } = useReports(scope, today, records, length);
  const measures = useType(scope, 'measurement');
  return (
    <PageState data={older}>
      {({ unreadable }) => (
        <PageState data={live}>
          {(list) => (
            <PageState data={measures}>
              {(all) => (
                <>
                  <Unreadable count={unreadable + list.unreadable + all.unreadable} />
                  {reports && events && (
                    <VisitScreen
                      child={child}
                      today={today}
                      timeZone={scope.timeZone}
                      report={reports.current}
                      events={events}
                      measures={all.events}
                      length={length}
                      onLength={setLength}
                      onPrint={() => window.print()}
                    />
                  )}
                </>
              )}
            </PageState>
          )}
        </PageState>
      )}
    </PageState>
  );
}
