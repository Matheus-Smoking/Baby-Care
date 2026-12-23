import { FoodsScreen } from '@/features/feeding/foods-screen';
import { useSheets, type ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { RecordSheets, useType } from './record-sheets';

export default function FoodsPage(props: ChildPageProps) {
  const data = useType(props.scope, 'solids');
  const meals = data.status === 'ready' ? data.value.events : [];
  const { sheets, creates, edits } = useSheets(props, '/alimentos', meals);
  return (
    <PageState data={data}>
      {({ unreadable }) => (
        <>
          <Unreadable count={unreadable} />
          <FoodsScreen
            meals={meals}
            timeZone={props.scope.timeZone}
            onNew={creates('refeicao')}
            onOpen={edits}
          />
          <RecordSheets {...sheets} />
        </>
      )}
    </PageState>
  );
}
