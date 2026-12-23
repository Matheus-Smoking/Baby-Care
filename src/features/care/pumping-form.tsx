import { useState } from 'react';
import { cleanNote, NOTE_MAX, PUMP_MAX_ML, type RecordOf } from '@/domain/events/event';
import { parseDecimal } from '@/domain/events/names';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { useTimes } from './times';

interface PumpingFormProps {
  /** Registro a editar, ou só os horários de um cronômetro que terminou. */
  initial: (Pick<RecordOf<'pumping'>, 'startAt' | 'endAt'> & Partial<RecordOf<'pumping'>>) | null;
  title: string;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'pumping'>) => void;
  onDelete?: (() => void) | undefined;
  deleteLabel?: string;
  onClose: () => void;
}

/** `null`: vazio. `undefined`: não é um volume aceito. */
const volume = (text: string, max: number) => {
  if (!text.trim()) return null;
  const value = parseDecimal(text);
  return value !== null && Number.isInteger(value) && value <= max ? value : undefined;
};
const shown = (value: number | null | undefined) => (value == null ? '' : String(value));

export function PumpingForm(props: PumpingFormProps) {
  const { initial, title, timeZone, birthAt, onSave, onDelete, deleteLabel, onClose } = props;
  const times = useTimes({ initial, timeZone, birthAt, endRequired: false });
  const [first] = useState({
    left: shown(initial?.data?.leftMl),
    right: shown(initial?.data?.rightMl),
    total: shown(initial?.data?.totalMl),
    note: initial?.note ?? '',
  });
  const [left, setLeft] = useState(first.left);
  const [right, setRight] = useState(first.right);
  const [total, setTotal] = useState(first.total);
  const [note, setNote] = useState(first.note);
  const [error, setError] = useState<string>();

  const leftMl = volume(left, PUMP_MAX_ML);
  const rightMl = volume(right, PUMP_MAX_ML);
  /** Com os dois lados, o total é a soma, e não se digita. */
  const sum = leftMl != null && rightMl != null ? leftMl + rightMl : null;

  const submit = (): Submission => {
    const time = times.check();
    const typed = sum ?? volume(total, 2 * PUMP_MAX_ML);
    const totalMl = typed ?? leftMl ?? rightMl;
    const problem =
      leftMl === undefined || rightMl === undefined || typed === undefined
        ? `Use números inteiros: até ${PUMP_MAX_ML} ml por lado.`
        : !totalMl
          ? 'Informe quanto saiu, no total ou por lado.'
          : totalMl < (leftMl ?? rightMl ?? 0)
            ? 'O total não pode ser menor que um dos lados.'
            : undefined;
    setError(problem);
    if (problem || !time || !totalMl || leftMl === undefined || rightMl === undefined)
      return { ok: false };
    return {
      ok: true,
      save: () =>
        onSave({
          type: 'pumping',
          ...time,
          note: cleanNote(note),
          data: { leftMl, rightMl, totalMl },
        }),
    };
  };
  const field = { inputMode: 'numeric', autoComplete: 'off' } as const;
  return (
    <FormSheet
      title={title}
      dirty={
        times.dirty ||
        left !== first.left ||
        right !== first.right ||
        total !== first.total ||
        note !== first.note
      }
      onSubmit={submit}
      onDelete={onDelete}
      deleteLabel={deleteLabel}
      onClose={onClose}
    >
      <p className="text-muted">
        Este leite não entra no que o bebê tomou. Ao oferecer, registre a mamadeira.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Esquerdo (ml)" {...field} value={left} onChange={setLeft} />
        <TextField label="Direito (ml)" {...field} value={right} onChange={setRight} />
      </div>
      <TextField
        label="Total (ml)"
        {...field}
        value={sum === null ? total : String(sum)}
        readOnly={sum !== null}
        hint={sum === null ? 'Basta o total, se não mediu por lado' : 'Soma dos dois lados'}
        error={error}
        onChange={setTotal}
      />
      <DateTimeField
        label="Início"
        value={times.start}
        onChange={times.setStart}
        error={times.errors.startAt}
      />
      <DateTimeField
        label="Fim (opcional)"
        value={times.end}
        onChange={times.setEnd}
        error={times.errors.endAt}
      />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
