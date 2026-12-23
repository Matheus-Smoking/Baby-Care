import { useCallback, useMemo } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import type { PhotoChange } from '@/data/family-repository';
import {
  addMilestone,
  deleteMilestone,
  newMilestoneId,
  observeMilestones,
  updateMilestone,
  type MilestoneList,
} from '@/data/milestone-repository';
import type { RecordScope } from '@/data/record-repository';
import {
  isReference,
  milestoneTitle,
  type Milestone,
  type MilestoneRecord,
} from '@/domain/milestones/milestones';
import { MilestoneForm, MilestoneView } from '@/features/milestones/milestone-form';
import { MilestonesScreen } from '@/features/milestones/milestones-screen';
import type { ChildPageProps } from './child-page';
import { PageState, Unreadable } from './page-state';
import { RULES_NEEDED } from './record-actions';
import { photoChange, useClose, WithPhoto } from './record-sheets';
import { useFirst } from './use-first';
import { useObserved, type Subscribe } from './use-observed';
import { useSave, type Save } from './use-save';

const HOME = '/marcos';

function milestoneActions(scope: RecordScope, save: Save) {
  const { uid, familyId, childId } = scope;
  const place = { familyId, childId };
  return {
    add(reference: string | null, record: MilestoneRecord, photo: string | null) {
      const id = reference ?? newMilestoneId(place);
      save(addMilestone(uid, place, id, record, photo), {
        message: 'Conquista salva',
        undo: () => save(deleteMilestone(uid, place, id)),
        refused: RULES_NEEDED,
      });
    },
    update(id: string, record: MilestoneRecord, photo: PhotoChange) {
      save(updateMilestone(uid, place, id, record, photo), {
        message: 'Conquista salva',
        refused: RULES_NEEDED,
      });
    },
    remove({ id, ...record }: Milestone, photo: string | null) {
      save(deleteMilestone(uid, place, id), {
        message: 'Registro apagado',
        undo: () => save(addMilestone(uid, place, id, { ...record, photo: photo !== null }, photo)),
      });
    },
  };
}
type MilestoneActions = ReturnType<typeof milestoneActions>;

export default function MilestonesPage({ scope, child, today, editable }: ChildPageProps) {
  const { uid, familyId, childId, timeZone } = scope;
  const save = useSave();
  const navigate = useNavigate();
  const data = useObserved(
    useCallback<Subscribe<MilestoneList>>(
      (next, fail) => observeMilestones({ familyId, childId }, next, fail),
      [familyId, childId],
    ),
  );
  const actions = useMemo(
    () => milestoneActions({ uid, familyId, childId, timeZone }, save),
    [uid, familyId, childId, timeZone, save],
  );
  const open = (path: string) => void navigate(`${HOME}/${path}`, { preventScrollReset: true });
  return (
    <PageState data={data}>
      {({ milestones, unreadable }) => (
        <>
          <Unreadable count={unreadable} />
          <MilestonesScreen
            child={child}
            today={today}
            milestones={milestones}
            onNew={editable ? () => open('nova') : null}
            onOpen={(id) => open(`item/${id}`)}
          />
          <Routes>
            <Route
              path="nova"
              element={
                editable ? (
                  <MilestoneSheet {...{ scope, child, today, editable, milestones, actions }} />
                ) : (
                  <Navigate to={HOME} replace />
                )
              }
            />
            <Route
              path="item/:id"
              element={
                <MilestoneSheet {...{ scope, child, today, editable, milestones, actions }} />
              }
            />
            <Route path="*" element={null} />
          </Routes>
        </>
      )}
    </PageState>
  );
}

interface MilestoneSheetProps extends Pick<
  ChildPageProps,
  'scope' | 'child' | 'today' | 'editable'
> {
  milestones: readonly Milestone[];
  actions: MilestoneActions;
}

function MilestoneSheet(props: MilestoneSheetProps) {
  const { scope, child, today, editable, milestones, actions } = props;
  const { id } = useParams();
  const onClose = useClose(HOME);
  const initial = useFirst(() => milestones.find((m) => m.id === id) ?? null);
  const reference = id && isReference(id) ? id : null;
  if (id && !initial && !(reference && editable)) return <Navigate to={HOME} replace />;
  const form = (photo: string | null) =>
    initial && !editable ? (
      <MilestoneView milestone={initial} photo={photo} onClose={onClose} />
    ) : (
      <MilestoneForm
        reference={reference && milestoneTitle({ id: reference, title: null })}
        initial={initial}
        photo={photo}
        birthDate={child.birthDate}
        today={today}
        onSave={(record, chosen) =>
          initial
            ? actions.update(initial.id, record, photoChange(photo, chosen))
            : actions.add(reference, record, chosen)
        }
        onDelete={initial ? () => actions.remove(initial, photo) : undefined}
        onClose={onClose}
      />
    );
  return initial?.photo ? (
    <WithPhoto place={scope} name={`m-${initial.id}`} onClose={onClose}>
      {form}
    </WithPhoto>
  ) : (
    form(null)
  );
}
