import type { BabyEvent } from '@/domain/events/event';
import { HealthScreen } from '@/features/health/health-screen';
import { useSheets, type ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { authorName, RecordSheets, useType } from './record-sheets';
import { useMinute } from './use-now';

export default function HealthPage(props: ChildPageProps) {
  const { scope, child, authorOf } = props;
  const now = useMinute();
  const temperatures = useType(scope, 'temperature');
  const medicines = useType(scope, 'medicine');
  const events: BabyEvent[] = [
    ...(temperatures.status === 'ready' ? temperatures.value.events : []),
    ...(medicines.status === 'ready' ? medicines.value.events : []),
  ];
  const { sheets, creates, edits } = useSheets(props, '/saude', events);
  return (
    <PageState data={temperatures}>
      {(warm) => (
        <PageState data={medicines}>
          {(given) => (
            <>
              <Unreadable count={warm.unreadable + given.unreadable} />
              <HealthScreen
                birthDate={child.birthDate}
                now={now}
                timeZone={scope.timeZone}
                temperatures={warm.events}
                medicines={given.events}
                authorOf={authorName(authorOf)}
                onTemperature={creates('temperatura')}
                onMedicine={creates('remedio')}
                onOpen={edits}
              />
              <RecordSheets {...sheets} />
            </>
          )}
        </PageState>
      )}
    </PageState>
  );
}
