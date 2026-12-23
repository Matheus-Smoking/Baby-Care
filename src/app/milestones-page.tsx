import { useCallback, useMemo } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import { removePhoto, savePhoto } from '@/data/family-repository';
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
import { useClose, WithPhoto } from './record-sheets';
import { useFirst } from './use-first';
import { useObserved, type Subscribe } from './use-observed';
import { useSave, type Save } from './use-save';

const HOME = '/marcos';

function milestoneActions(scope: RecordScope, save: Save) {
  const { uid, familyId, childId } = scope;
  const place = { familyId, childId };
  const putPhoto = (id: string, photo: string) =>
    save(savePhoto(uid, familyId, childId, `m-${id}`, photo), {
      refused: 'A foto não foi aceita. O registro continua sem ela.',
    });
  const dropPhoto = (id: string) => save(removePhoto(familyId, childId, `m-${id}`));
  const drop = (id: string, hasPhoto: boolean) => {
    if (hasPhoto) dropPhoto(id);
    return deleteMilestone(place, id);
  };
  return {
    add(reference: string | null, record: MilestoneRecord, photo: string | null) {
      const id = reference ?? newMilestoneId(place);
      if (photo) putPhoto(id, photo);
      save(addMilestone(uid, place, id, record), {
        message: 'Conquista salva',
        undo: () => save(drop(id, photo !== null)),
        refused: RULES_NEEDED,
      });
    },
    update(id: string, record: MilestoneRecord, before: string | null, photo: string | null) {
      if (photo && photo !== before) putPhoto(id, photo);
      else if (!photo && before) dropPhoto(id);
      save(updateMilestone(uid, place, id, record), {
        message: 'Conquista salva',
        refused: RULES_NEEDED,
      });
    },
    remove({ id, ...record }: Milestone, photo: string | null) {
      save(drop(id, record.photo), {
        message: 'Registro apagado',
        undo: () => {
          if (photo) putPhoto(id, photo);
          save(addMilestone(uid, place, id, { ...record, photo: photo !== null }));
        },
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
            ? actions.update(initial.id, record, photo, chosen)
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
