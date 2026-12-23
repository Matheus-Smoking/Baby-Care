import { useState } from 'react';
import { cleanNote, type RecordOf } from '@/domain/events/event';
import { Checkbox } from '@/ui/checkbox';
import { DateTimeField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { NoteField } from './timed-form';
import { useTimes } from './times';

interface PottyFormProps {
  initial: RecordOf<'potty'> | null;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'potty'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function PottyForm(props: PottyFormProps) {
  const { initial, timeZone, birthAt, onSave, onDelete, onClose } = props;
  const times = useTimes({ initial, timeZone, birthAt, endRequired: false });
  const [pee, setPee] = useState(initial?.data.pee ?? false);
  const [poop, setPoop] = useState(initial?.data.poop ?? false);
  const [note, setNote] = useState(initial?.note ?? '');
  const submit = (): Submission => {
    const time = times.check();
    if (!time) return { ok: false };
    return {
      ok: true,
      save: () =>
        onSave({
          type: 'potty',
          startAt: time.startAt,
          endAt: null,
          note: cleanNote(note),
          data: { pee, poop },
        }),
    };
  };
  return (
    <FormSheet
      title={initial ? 'Editar penico' : 'Penico'}
      dirty={
        times.dirty ||
        pee !== (initial?.data.pee ?? false) ||
        poop !== (initial?.data.poop ?? false) ||
        note !== (initial?.note ?? '')
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <div>
        <Checkbox checked={pee} onChange={setPee}>
          Fez xixi
        </Checkbox>
        <Checkbox checked={poop} onChange={setPoop}>
          Fez cocô
        </Checkbox>
        <p className="text-sm text-muted">Sem marcar nada, fica registrado que sentou e não fez.</p>
      </div>
      <DateTimeField
        label="Horário"
        value={times.start}
        onChange={times.setStart}
        error={times.errors.startAt}
      />
      <NoteField value={note} onChange={setNote} />
    </FormSheet>
  );
}
