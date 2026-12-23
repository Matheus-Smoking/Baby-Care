import { useState } from 'react';
import { formatNumber } from '@/domain/events/describe';
import {
  checkTimes,
  cleanNote,
  MEASURE_LIMITS,
  NOTE_MAX,
  type BabyEvent,
  type MeasurementData,
  type RecordOf,
} from '@/domain/events/event';
import { parseDecimal } from '@/domain/events/names';
import { isUnlikely } from '@/domain/growth/growth';
import { resolveLocal, toLocal } from '@/domain/time/clock';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';

const fields = [
  { key: 'weightG', label: 'Peso (kg)', divisor: 1000, unit: 'kg' },
  { key: 'heightMm', label: 'Comprimento ou altura (cm)', divisor: 10, unit: 'cm' },
  { key: 'headMm', label: 'Perímetro da cabeça (cm)', divisor: 10, unit: 'cm' },
] as const;
type Key = (typeof fields)[number]['key'];
type Texts = Record<Key, string>;
const same = (a: Texts, b: Texts) => fields.every(({ key }) => a[key] === b[key]);

interface MeasurementFormProps {
  initial: BabyEvent<'measurement'> | null;
  /** Outras medidas, para notar um provável erro de digitação. */
  others: readonly BabyEvent<'measurement'>[];
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'measurement'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function MeasurementForm(props: MeasurementFormProps) {
  const { initial, others, timeZone, birthAt, onSave, onDelete, onClose } = props;
  const [first] = useState(() => {
    const at = initial?.startAt ?? Date.now();
    const text = (value: number | null | undefined, divisor: number) =>
      value == null ? '' : String(value / divisor).replace('.', ',');
    return {
      at,
      when: toLocal(at, timeZone),
      note: initial?.note ?? '',
      texts: {
        weightG: text(initial?.data.weightG, 1000),
        heightMm: text(initial?.data.heightMm, 10),
        headMm: text(initial?.data.headMm, 10),
      },
    };
  });
  const [when, setWhen] = useState(first.when);
  const [texts, setTexts] = useState<Texts>(first.texts);
  const [note, setNote] = useState(first.note);
  const [errors, setErrors] = useState<Partial<Record<Key | 'when', string>>>({});

  const submit = (): Submission => {
    const found: typeof errors = {};
    const data: MeasurementData = { weightG: null, heightMm: null, headMm: null };
    for (const { key, divisor, unit } of fields) {
      if (!texts[key].trim()) continue;
      const typed = parseDecimal(texts[key]);
      const value = typed === null ? null : Math.round(typed * divisor);
      const { min, max } = MEASURE_LIMITS[key];
      if (value === null || value < min || value > max)
        found[key] =
          `Informe um valor entre ${formatNumber(min / divisor)} e ${formatNumber(max / divisor)} ${unit}.`;
      else data[key] = value;
    }
    if (fields.every(({ key }) => !texts[key].trim()))
      found.weightG = 'Preencha pelo menos uma medida.';
    const startAt = resolveLocal(when, first.at, timeZone);
    const problem = checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;
    if (problem) found.when = problem;
    setErrors(found);
    if (Object.keys(found).length > 0 || startAt === null) return { ok: false };
    return {
      ok: true,
      warning: isUnlikely(
        data,
        startAt,
        others.filter(({ id }) => id !== initial?.id),
      )
        ? 'A diferença para a medida anterior é grande. Confira o número e a unidade.'
        : null,
      save: () =>
        onSave({ type: 'measurement', startAt, endAt: null, note: cleanNote(note), data }),
    };
  };

  return (
    <FormSheet
      title={initial ? 'Editar medidas' : 'Medidas'}
      dirty={when !== first.when || note !== first.note || !same(texts, first.texts)}
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      {fields.map(({ key, label }) => (
        <TextField
          key={key}
          label={label}
          inputMode="decimal"
          autoComplete="off"
          value={texts[key]}
          error={errors[key]}
          onChange={(value) => setTexts({ ...texts, [key]: value })}
        />
      ))}
      <DateTimeField label="Quando mediu" value={when} onChange={setWhen} error={errors.when} />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
