import { useState } from 'react';
import { activityLabels } from '@/domain/events/describe';
import {
  activityKindSchema,
  cleanNote,
  NOTE_MAX,
  type ActivityData,
  type RecordOf,
} from '@/domain/events/event';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { cx } from '@/ui/tone';
import { useTimes } from './times';

type Plain = 'tummyTime' | 'contraction';
interface Common<T extends Plain | 'activity'> {
  initial: RecordOf<T> | null;
  title: string;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<T>) => void;
  onDelete?: (() => void) | undefined;
  deleteLabel?: string;
  onClose: () => void;
}

/** Registro que só tem começo e fim. */
interface PlainFormProps<T extends Plain> extends Omit<Common<T>, 'initial'> {
  type: T;
  initial: { startAt: number; endAt: number; note: string | null } | null;
}
export function PlainForm<T extends Plain>(props: PlainFormProps<T>) {
  const { type, initial, onSave, timeZone, birthAt, ...sheet } = props;
  const times = useTimes({ initial, timeZone, birthAt, endRequired: true });
  const [note, setNote] = useState(initial?.note ?? '');
  const submit = (): Submission => {
    const time = times.check();
    if (!time || time.endAt === null) return { ok: false };
    const { startAt, endAt } = time;
    return {
      ok: true,
      save: () => onSave({ type, startAt, endAt, note: cleanNote(note), data: {} } as RecordOf<T>),
    };
  };
  return (
    <FormSheet {...sheet} dirty={times.dirty || note !== (initial?.note ?? '')} onSubmit={submit}>
      <TimeFields times={times} endLabel="Fim" />
      <NoteField value={note} onChange={setNote} />
    </FormSheet>
  );
}

const fixed = activityKindSchema.options
  .filter((kind) => kind !== 'custom')
  .map((kind): ActivityData => ({ kind, name: null }));
const keyOf = ({ kind, name }: ActivityData) => name ?? kind;

interface ActivityFormProps extends Common<'activity'> {
  /** Atividades criadas pela família. */
  custom: readonly string[];
}

export function ActivityForm(props: ActivityFormProps) {
  const { initial, custom, onSave, timeZone, birthAt, ...sheet } = props;
  const times = useTimes({ initial, timeZone, birthAt, endRequired: false });
  const [data, setData] = useState<ActivityData | null>(initial?.data ?? null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [missing, setMissing] = useState(false);
  // A atividade do registro continua aqui mesmo que a família a tenha tirado da lista.
  const own = initial?.data.name;
  const names = own && !custom.includes(own) ? [...custom, own] : custom;
  const options = [...fixed, ...names.map((name): ActivityData => ({ kind: 'custom', name }))];
  const submit = (): Submission => {
    const time = times.check();
    setMissing(!data);
    if (!time || !data) return { ok: false };
    return {
      ok: true,
      save: () => onSave({ type: 'activity', ...time, note: cleanNote(note), data }),
    };
  };
  return (
    <FormSheet
      {...sheet}
      dirty={
        times.dirty ||
        note !== (initial?.note ?? '') ||
        (data !== null && (!initial || keyOf(data) !== keyOf(initial.data)))
      }
      onSubmit={submit}
    >
      <fieldset>
        <legend className="mb-1.5 font-semibold">Atividade</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((option) => {
            const active = data !== null && keyOf(data) === keyOf(option);
            return (
              <button
                key={keyOf(option)}
                type="button"
                aria-pressed={active}
                onClick={() => setData(option)}
                className={cx(
                  'min-h-12 max-w-full rounded-2xl px-4 font-semibold break-words',
                  active ? 'bg-accent text-on-accent' : 'bg-sunken text-text',
                )}
              >
                {option.name ?? activityLabels[option.kind]}
              </button>
            );
          })}
        </div>
        {missing && !data && (
          <p role="alert" className="mt-1.5 text-sm text-danger">
            Escolha a atividade.
          </p>
        )}
      </fieldset>
      <TimeFields times={times} endLabel="Fim (opcional)" />
      <NoteField value={note} onChange={setNote} />
    </FormSheet>
  );
}

function TimeFields({ times, endLabel }: { times: ReturnType<typeof useTimes>; endLabel: string }) {
  return (
    <>
      <DateTimeField
        label="Início"
        value={times.start}
        onChange={times.setStart}
        error={times.errors.startAt}
      />
      <DateTimeField
        label={endLabel}
        value={times.end}
        onChange={times.setEnd}
        error={times.errors.endAt}
      />
    </>
  );
}

export function NoteField(props: { value: string; onChange: (value: string) => void }) {
  return <TextField label="Observação (opcional)" maxLength={NOTE_MAX} {...props} />;
}
