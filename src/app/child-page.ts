import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { RecordScope } from '@/data/record-repository';
import type { BabyEvent } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import { nightOf } from '@/domain/sleep/settings';
import type { CivilDate } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import type { Records } from './home-area';
import { recordActions } from './record-actions';
import type { SheetProps } from './record-sheets';
import { useSave } from './use-save';

/** O que toda página da criança recebe. */
export interface ChildPageProps {
  scope: RecordScope;
  child: Child;
  today: CivilDate;
  editable: boolean;
  records: Records;
  authorOf: ((uid: string) => string) | null;
}

const NO_TIMERS = {
  sleep: null,
  nursing: null,
  pumping: null,
  tummyTime: null,
  contraction: null,
  broken: [],
};

/** Painéis de registro abertos dentro da página `home`, sem sair dela. */
export function useSheets(
  { scope, child, records, authorOf, editable }: ChildPageProps,
  home: string,
  events: readonly BabyEvent[],
) {
  const { uid, familyId, childId, timeZone } = scope;
  const save = useSave();
  const navigate = useNavigate();
  const night = nightOf(child.sleepSettings);
  const actions = useMemo(
    () => recordActions({ uid, familyId, childId, timeZone }, save, night),
    [uid, familyId, childId, timeZone, save, night],
  );
  // Leva os filtros junto: ao fechar o painel, a página continua no mesmo ponto.
  const { search } = useLocation();
  const open = (path: string) =>
    void navigate(`${home}/${path}${search}`, { preventScrollReset: true });
  const sheets: SheetProps & { editable: boolean } = {
    home,
    place: scope,
    child,
    night,
    actions,
    events,
    timers: records.timers.status === 'ready' ? records.timers.value : NO_TIMERS,
    timeZone,
    birthAt: startOfDay(child.birthDate, timeZone),
    authorOf,
    editable,
  };
  return {
    sheets,
    /** Ação de abrir um formulário novo; `null` para quem só acompanha. */
    creates: (form: string) => (editable ? () => open(`novo/${form}`) : null),
    edits: editable ? (event: BabyEvent) => open(`registro/${event.id}`) : null,
  };
}
