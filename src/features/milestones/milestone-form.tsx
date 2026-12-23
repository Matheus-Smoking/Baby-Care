import { useState } from 'react';
import { cleanNote, NOTE_MAX } from '@/domain/events/event';
import {
  checkMilestone,
  MILESTONE_TITLE_MAX,
  milestoneTitle,
  type Milestone,
  type MilestoneRecord,
} from '@/domain/milestones/milestones';
import type { CivilDate } from '@/domain/time/civil-date';
import { fullDate } from '@/domain/time/period';
import { Sheet } from '@/ui/dialog';
import { TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { PhotoField } from '@/ui/photo-field';

interface MilestoneFormProps {
  /** `null`: conquista nova da família, com nome livre. */
  reference: string | null;
  initial: Milestone | null;
  photo: string | null;
  birthDate: CivilDate;
  today: CivilDate;
  onSave: (record: MilestoneRecord, photo: string | null) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function MilestoneForm(props: MilestoneFormProps) {
  const { reference, initial, birthDate, today, onSave, onDelete, onClose } = props;
  const [first] = useState({
    title: initial?.title ?? '',
    achievedOn: initial?.achievedOn ?? today,
    note: initial?.note ?? '',
    photo: props.photo,
  });
  const [title, setTitle] = useState(first.title);
  const [achievedOn, setAchievedOn] = useState(first.achievedOn);
  const [note, setNote] = useState(first.note);
  const [photo, setPhoto] = useState(first.photo);
  const [errors, setErrors] = useState<{ title?: string; achievedOn?: string }>({});

  const submit = (): Submission => {
    const record: MilestoneRecord = {
      title: reference ? null : title.trim(),
      achievedOn,
      note: cleanNote(note),
      photo: photo !== null,
    };
    const found = checkMilestone(record, birthDate, today);
    setErrors(found);
    if (Object.keys(found).length > 0) return { ok: false };
    return { ok: true, save: () => onSave(record, photo) };
  };

  return (
    <FormSheet
      title={reference ?? (initial ? 'Editar conquista' : 'Nova conquista')}
      dirty={
        title !== first.title ||
        achievedOn !== first.achievedOn ||
        note !== first.note ||
        photo !== first.photo
      }
      onSubmit={submit}
      onDelete={onDelete}
      deleteLabel="Apagar este registro"
      onClose={onClose}
    >
      {!reference && (
        <TextField
          label="O que aconteceu"
          value={title}
          maxLength={MILESTONE_TITLE_MAX}
          error={errors.title}
          onChange={setTitle}
        />
      )}
      <TextField
        label="Quando"
        type="date"
        value={achievedOn}
        max={today}
        error={errors.achievedOn}
        onChange={setAchievedOn}
      />
      <PhotoField label="Foto (opcional)" photo={photo} onChange={setPhoto} />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}

interface MilestoneViewProps {
  milestone: Milestone;
  photo: string | null;
  onClose: () => void;
}

/** Para quem só acompanha. */
export function MilestoneView({ milestone, photo, onClose }: MilestoneViewProps) {
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={milestoneTitle(milestone)}
      description={`Em ${fullDate(milestone.achievedOn)}`}
    >
      {photo && <img src={photo} alt="Foto da conquista" className="mb-3 w-full rounded-2xl" />}
      {milestone.note && <p className="break-words">{milestone.note}</p>}
    </Sheet>
  );
}
