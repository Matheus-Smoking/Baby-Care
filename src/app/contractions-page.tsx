import { useNavigate } from 'react-router';
import { ContractionsScreen } from '@/features/pregnancy/contractions-screen';
import { useSheets, type ChildPageProps } from './child-page';
import { PLAIN } from './home-area';
import { PageState, Unreadable } from './page-state';
import { plainEnd, RecordSheets, useType } from './record-sheets';

export default function ContractionsPage(props: ChildPageProps) {
  const { scope, records } = props;
  const data = useType(scope, 'contraction');
  const events = data.status === 'ready' ? data.value.events : [];
  const { sheets, creates, edits } = useSheets(props, '/contracoes', events);
  const navigate = useNavigate();
  const { actions } = sheets;
  const onManual = creates('contracao');
  return (
    <PageState data={data}>
      {({ unreadable }) => (
        <PageState data={records.timers}>
          {({ contraction: timer }) => (
            <>
              <Unreadable count={unreadable} />
              <ContractionsScreen
                events={events}
                timer={timer}
                timeZone={scope.timeZone}
                actions={
                  onManual && {
                    onManual,
                    onStart: () => actions.startPlain('contraction'),
                    onFinish: () => {
                      if (!timer) return;
                      const { startAt } = timer;
                      const endAt = plainEnd(timer);
                      if (endAt - startAt > PLAIN.contraction.limit)
                        void navigate(PLAIN.contraction.review);
                      else
                        actions.finishPlain(timer, {
                          type: 'contraction',
                          startAt,
                          endAt,
                          note: null,
                          data: {},
                        });
                    },
                  }
                }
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
