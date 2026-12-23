import type { RecordScope } from '@/data/record-repository';
import type { Child } from '@/domain/family/child';
import { baseFor } from '@/domain/sleep/prediction';
import { AUTOMATIC } from '@/domain/sleep/settings';
import type { CivilDate } from '@/domain/time/civil-date';
import { SleepScreen } from '@/features/sleep/sleep-screen';
import { SleepSettingsScreen } from '@/features/sleep/sleep-settings-screen';
import type { Records } from './home-area';
import { useChildSettings } from './use-child-settings';
import { useForecast } from './use-forecast';

interface SleepPageProps {
  child: Child;
  today: CivilDate;
  timeZone: string;
  records: Records;
}

export function SleepPage({ child, today, timeZone, records }: SleepPageProps) {
  const view = useForecast(records, child, today, timeZone);
  return <SleepScreen {...view} settings={child.sleepSettings} timeZone={timeZone} />;
}

interface SleepSettingsPageProps {
  scope: Pick<RecordScope, 'uid' | 'familyId'>;
  child: Child;
  today: CivilDate;
  editable: boolean;
}

export function SleepSettingsPage({ scope, child, today, editable }: SleepSettingsPageProps) {
  const save = useChildSettings(scope, child);
  return (
    <SleepSettingsScreen
      settings={child.sleepSettings}
      reference={baseFor(child, AUTOMATIC, today)}
      editable={editable}
      onSave={(sleepSettings) => save({ sleepSettings }, 'Ajustes de sono salvos')}
    />
  );
}
