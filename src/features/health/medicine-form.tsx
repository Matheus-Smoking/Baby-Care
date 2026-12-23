import { useState } from 'react';
import { formatDose, unitLabels } from '@/domain/events/describe';
import {
  checkTimes,
  cleanNote,
  DOSE_MAX,
  doseUnitSchema,
  MEDICINE_NAME_MAX,
  NOTE_MAX,
  type BabyEvent,
  type DoseUnit,
  type RecordOf,
} from '@/domain/events/event';
import { parseDecimal } from '@/domain/events/names';
import { lastDose, repeatWarning } from '@/domain/health/health';
import { civilDateAt } from '@/domain/time/civil-date';
import { fromLocal, formatTime, resolveLocal, toLocal } from '@/domain/time/clock';
import { shortDate } from '@/domain/time/period';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';

const units = doseUnitSchema.options.map((value) => ({ value, label: unitLabels[value] }));

interface MedicineFormProps {
  initial: BabyEvent<'medicine'> | null;
  /** Doses de toda a família. `null` enquanto não foi possível carregar. */
  medicines: readonly BabyEvent<'medicine'>[] | null;
  authorOf: (uid: string) => string;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'medicine'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

const startProblem = (startAt: number | null, birthAt: number) =>
  checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;

export function MedicineForm(props: MedicineFormProps) {
  const { initial, medicines, authorOf, timeZone, birthAt, onSave, onDelete, onClose } = props;
  const [first] = useState(() => {
    const at = initial?.startAt ?? Date.now();
    const data = initial?.data;
    return {
      at,
      when: toLocal(at, timeZone),
      name: data?.name ?? '',
      dose: data ? String(data.dose).replace('.', ',') : '',
      unit: data?.unit ?? ('' as const),
      next: data?.nextAt ? toLocal(data.nextAt, timeZone) : '',
      note: initial?.note ?? '',
    };
  });
  const [when, setWhen] = useState(first.when);
  const [name, setName] = useState(first.name);
  const [dose, setDose] = useState(first.dose);
  const [unit, setUnit] = useState<DoseUnit | ''>(first.unit);
  const [next, setNext] = useState(first.next);
  const [note, setNote] = useState(first.note);
  const [errors, setErrors] = useState<
    Partial<Record<'when' | 'name' | 'dose' | 'unit' | 'next', string>>
  >({});

  const moment = (at: number) =>
    `${shortDate(civilDateAt(at, timeZone))} às ${formatTime(at, timeZone)}`;
  const startAt = resolveLocal(when, first.at, timeZone);
  const last =
    medicines && startAt !== null ? lastDose(name, medicines, startAt, initial?.id) : null;
  const names = [...new Set(medicines?.map(({ data }) => data.name))].slice(0, 20);

  const warningFor = (at: number) => {
    if (!medicines)
      return 'Não foi possível conferir as doses anteriores. Confirme com a família antes de repetir.';
    const reason = repeatWarning(last, at);
    if (!reason || !last) return null;
    const who = `${moment(last.startAt)}, por ${authorOf(last.createdBy)}`;
    return reason === 'before-next'
      ? `Este remédio já foi registrado em ${who}, e o próximo horário informado ainda não chegou. Confirme que não é uma dose repetida.`
      : `Este remédio já foi registrado em ${who}. Confirme que não é uma dose repetida.`;
  };

  const submit = (): Submission => {
    const found: typeof errors = {};
    const amount = parseDecimal(dose);
    const nextAt = next ? fromLocal(next, timeZone) : null;
    const problem = startProblem(startAt, birthAt);
    if (problem) found.when = problem;
    if (!name.trim()) found.name = 'Escreva o nome do remédio.';
    if (amount === null || amount <= 0 || amount > DOSE_MAX)
      found.dose = 'Informe a quantidade que foi dada.';
    if (!unit) found.unit = 'Escolha a unidade.';
    if (next && (nextAt === null || (startAt !== null && nextAt <= startAt)))
      found.next = 'O próximo horário precisa vir depois da dose.';
    setErrors(found);
    if (Object.keys(found).length > 0 || startAt === null || amount === null || !unit)
      return { ok: false };
    return {
      ok: true,
      warning: warningFor(startAt),
      save: () =>
        onSave({
          type: 'medicine',
          startAt,
          endAt: null,
          note: cleanNote(note),
          data: { name: name.trim(), dose: amount, unit, nextAt },
        }),
    };
  };

  return (
    <FormSheet
      title={initial ? 'Editar remédio' : 'Remédio'}
      dirty={
        when !== first.when ||
        name !== first.name ||
        dose !== first.dose ||
        unit !== first.unit ||
        next !== first.next ||
        note !== first.note
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <p className="text-muted">
        Anote o que foi dado. O aplicativo não calcula nem confere dose: siga a receita.
      </p>
      <TextField
        label="Nome do remédio"
        value={name}
        maxLength={MEDICINE_NAME_MAX}
        autoComplete="off"
        list="remedios"
        error={errors.name}
        onChange={setName}
      />
      <datalist id="remedios">
        {names.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      {last && (
        <p className="rounded-2xl bg-sunken px-4 py-3">
          Última dose: <strong>{formatDose(last.data.dose, last.data.unit)}</strong> em{' '}
          {moment(last.startAt)}, por {authorOf(last.createdBy)}.
          {last.data.nextAt !== null && ` Próximo horário informado: ${moment(last.data.nextAt)}.`}
        </p>
      )}
      <TextField
        label="Quantidade dada"
        inputMode="decimal"
        autoComplete="off"
        value={dose}
        error={errors.dose}
        onChange={setDose}
      />
      <div>
        <SegmentedControl
          label="Unidade"
          options={units}
          value={unit as DoseUnit}
          onChange={setUnit}
          columns={2}
        />
        {errors.unit && (
          <p role="alert" className="mt-1.5 text-sm text-danger">
            {errors.unit}
          </p>
        )}
      </div>
      <DateTimeField label="Horário" value={when} onChange={setWhen} error={errors.when} />
      <DateTimeField
        label="Próximo horário (opcional)"
        hint="Como está na receita."
        value={next}
        onChange={setNext}
        error={errors.next}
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
