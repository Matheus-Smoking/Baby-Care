import { InsightsScreen } from '@/features/insights/insights-screen';
import type { ChildPageProps } from './child-page';
import { PageState } from './page-state';
import { useInsights } from './use-insights';

export default function InsightsPage({ scope, today, records }: ChildPageProps) {
  const { visible, hidden, dismiss, restore } = useInsights(
    records,
    scope.childId,
    today,
    scope.timeZone,
  );
  return (
    <PageState data={records.history}>
      {() => (
        <PageState data={records.events}>
          {() => (
            <InsightsScreen
              insights={visible}
              dismissed={hidden}
              onDismiss={dismiss}
              onRestore={restore}
            />
          )}
        </PageState>
      )}
    </PageState>
  );
}
