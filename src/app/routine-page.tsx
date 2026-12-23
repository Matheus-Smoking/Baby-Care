import { baseFor } from '@/domain/sleep/prediction';
import { AUTOMATIC, NAPS_LIMIT, nightOf } from '@/domain/sleep/settings';
import { MINUTE } from '@/domain/time/clock';
import { RoutineScreen } from '@/features/routine/routine-screen';
import { Skeleton } from '@/ui/states';
import type { ChildPageProps } from './child-page';
import { useChildSettings } from './use-child-settings';
import { useForecast } from './use-forecast';

/** Sem registros nem ajuste, só um ponto de partida para a pessoa mudar. */
const FIRST_NAPS = 3;

export default function RoutinePage(props: ChildPageProps) {
  const { scope, child, today, editable, records } = props;
  const save = useChildSettings(scope, child);
  const { state, stats } = useForecast(records, child, today, scope.timeZone);
  if (state.status === 'loading') return <Skeleton label="Abrindo os registros" />;
  const settings = child.sleepSettings ?? AUTOMATIC;
  const base = baseFor(child, settings, today);
  const typical = stats?.napsPerDay ? Math.round(stats.napsPerDay) : FIRST_NAPS;
  return (
    <RoutineScreen
      routine={child.routine}
      suggested={{
        bed: nightOf(child.sleepSettings).start,
        naps: settings.naps ?? Math.min(NAPS_LIMIT, typical),
      }}
      range={base && { min: base.min / MINUTE, max: base.max / MINUTE }}
      editable={editable}
      onSave={(routine) => save({ routine }, routine ? 'Rotina salva' : 'Rotina apagada')}
    />
  );
}
