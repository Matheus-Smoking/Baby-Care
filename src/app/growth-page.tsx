import type { GrowthTable } from '@/domain/growth/growth';
import { WHO_LMS } from '@/domain/growth/who-lms';
import { GrowthScreen } from '@/features/growth/growth-screen';
import { useSheets, type ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { RecordSheets, useType } from './record-sheets';

const tableFor = (sex: 'male' | 'female' | null): GrowthTable | null =>
  sex && {
    weight: WHO_LMS.weight[sex],
    length: WHO_LMS.length[sex],
    head: WHO_LMS.head[sex],
  };

export default function GrowthPage(props: ChildPageProps) {
  const { scope, child, today } = props;
  const data = useType(scope, 'measurement');
  const events = data.status === 'ready' ? data.value.events : [];
  const { sheets, creates, edits } = useSheets(props, '/crescimento', events);
  return (
    <PageState data={data}>
      {({ unreadable }) => (
        <>
          <Unreadable count={unreadable} />
          <GrowthScreen
            child={child}
            today={today}
            timeZone={scope.timeZone}
            events={events}
            table={tableFor(child.sexForCurves)}
            onNew={creates('medidas')}
            onOpen={edits}
          />
          <RecordSheets {...sheets} />
        </>
      )}
    </PageState>
  );
}
