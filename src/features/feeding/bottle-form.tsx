import { useState } from 'react';
import { milkLabels } from '@/domain/events/describe';
import {
  BOTTLE_MAX_ML,
  checkTimes,
  cleanNote,
  milkSchema,
  NOTE_MAX,
  type BabyEvent,
  type RecordOf,
} from '@/domain/events/event';
import { isUnusualAmount } from '@/domain/events/summary';
import { resolveLocal, toLocal } from '@/domain/time/clock';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';
import { Stepper } from '@/ui/stepper';

const milks = milkSchema.options.map((value) => ({ value, label: milkLabels[value] }));
/** Só um ponto de partida para os botões; não é recomendação de volume. */
const FIRST_AMOUNT = 60;

interface BottleFormProps {
  initial: BabyEvent<'bottle'> | null;
  /** Última mamadeira: um novo registro começa igual a ela. */
  last: BabyEvent<'bottle'> | undefined;
  events: readonly BabyEvent[];
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'bottle'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function BottleForm({
  initial,
  last,
  events,
  timeZone,
  birthAt,
  onSave,
  onDelete,
  onClose,
}: BottleFormProps) {
  const [first] = useState(() => {
    const from = (initial ?? last)?.data;
    const at = initial?.startAt ?? Date.now();
    return {
      at,
      when: toLocal(at, timeZone),
      amount: from?.amountMl ?? FIRST_AMOUNT,
      milk: from?.milk ?? 'breast',
      note: initial?.note ?? '',
    };
  });
  const [when, setWhen] = useState(first.when);
  const [amountMl, setAmount] = useState(first.amount);
  const [milk, setMilk] = useState(first.milk);
  const [note, setNote] = useState(first.note);
  const [error, setError] = useState<string>();

  const submit = (): Submission => {
    const startAt = resolveLocal(when, first.at, timeZone);
    const problem = checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;
    setError(problem);
    if (problem || startAt === null) return { ok: false };
    return {
      ok: true,
      warning: isUnusualAmount(amountMl, events, initial?.id)
        ? `${amountMl} ml é bem mais do que o habitual nos seus registros. A quantidade está certa?`
        : null,
      save: () =>
        onSave({
          type: 'bottle',
          startAt,
          endAt: null,
          note: cleanNote(note),
          data: { amountMl, milk },
        }),
    };
  };

  return (
    <FormSheet
      title={initial ? 'Editar mamadeira' : 'Mamadeira'}
      dirty={
        when !== first.when ||
        amountMl !== first.amount ||
        milk !== first.milk ||
        note !== first.note
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      {!initial && last && (
        <p className="text-muted">
          Igual à última: {last.data.amountMl} ml, {milkLabels[last.data.milk].toLowerCase()}.
        </p>
      )}
      <Stepper
        label="Quantidade"
        value={amountMl}
        onChange={setAmount}
        min={1}
        max={BOTTLE_MAX_ML}
        step={10}
        unit="ml"
      />
      <SegmentedControl label="Leite" options={milks} value={milk} onChange={setMilk} columns={2} />
      <DateTimeField label="Horário" value={when} onChange={setWhen} error={error} />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
