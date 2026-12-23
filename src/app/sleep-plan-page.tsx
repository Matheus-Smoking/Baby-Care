import { ageOn, correctedAgeOn } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import { daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { SleepPlanScreen } from '@/features/guides/sleep-plan-screen';
import type { ChildPageProps } from './child-page';
import { useChildSettings } from './use-child-settings';

function monthsOf(child: Child, today: CivilDate) {
  if (daysBetween(child.birthDate, today) < 0) return 0;
  const corrected = correctedAgeOn(child, today);
  if (corrected.kind === 'corrected') return corrected.age.months;
  return corrected.kind === 'before-due-date' ? 0 : ageOn(child.birthDate, today).months;
}

export default function SleepPlanPage({ scope, child, today, editable }: ChildPageProps) {
  const save = useChildSettings(scope, child);
  return (
    <SleepPlanScreen
      plan={child.sleepPlan}
      months={monthsOf(child, today)}
      today={today}
      editable={editable}
      onSave={(sleepPlan) => save({ sleepPlan }, sleepPlan ? 'Plano salvo' : 'Plano encerrado')}
    />
  );
}
