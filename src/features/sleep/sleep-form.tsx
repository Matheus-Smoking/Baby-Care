import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  checkTimes,
  cleanNote,
  NOTE_MAX,
  type BabyEvent,
  type RecordOf,
  type SleepKind,
  type TimeErrors,
} from '@/domain/events/event';
import type { NightPeriod } from '@/domain/sleep/settings';
import { classifySleep, findOverlap, isUnusuallyLong } from '@/domain/sleep/sleep';
import { formatDuration, formatTime, resolveLocal, toLocal } from '@/domain/time/clock';
import { Button, IconButton } from '@/ui/button';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';

const kinds = [
  { value: 'nap', label: 'Soneca' },
  { value: 'night', label: 'Noite' },
] as const;

export interface SleepFormProps {
  /** Registro a editar, ou o resultado do cronômetro que precisa de conferência. */
  initial: RecordOf<'sleep'> | null;
  id?: string;
  title: string;
  notice?: string;
  others: readonly BabyEvent<'sleep'>[];
  /** Período usado para sugerir soneca ou noite. */
  night: NightPeriod;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'sleep'>) => void;
  onDelete?: (() => void) | undefined;
  deleteLabel?: string | undefined;
  onClose: () => void;
}

interface WakingRow {
  key: string;
  from: string;
  to: string;
}

export function SleepForm({
  initial,
  id,
  title,
  notice,
  others,
  night,
  timeZone,
  birthAt,
  onSave,
  onDelete,
  deleteLabel,
  onClose,
}: SleepFormProps) {
  const local = (at: number | undefined) => (at === undefined ? '' : toLocal(at, timeZone));
  const [first] = useState(() => ({
    start: local(initial?.startAt),
    end: initial ? local(initial.endAt) : toLocal(Date.now(), timeZone),
    kind: initial?.data.kindSource === 'user' ? initial.data.kind : null,
    wakings: Object.entries(initial?.data.wakings ?? {})
      .sort(([, a], [, b]) => a.startAt - b.startAt)
      .map(([key, w]): WakingRow => ({ key, from: local(w.startAt), to: local(w.endAt) })),
    note: initial?.note ?? '',
  }));
  const [start, setStart] = useState(first.start);
  const [end, setEnd] = useState(first.end);
  const [chosen, setChosen] = useState<SleepKind | null>(first.kind);
  const [wakings, setWakings] = useState(first.wakings);
  const [note, setNote] = useState(first.note);
  const [errors, setErrors] = useState<TimeErrors & { wakings?: string }>({});

  const startAt = resolveLocal(start, initial?.startAt ?? null, timeZone);
  const endAt = resolveLocal(end, initial?.endAt ?? null, timeZone);
  const valid = startAt !== null && endAt !== null && endAt > startAt;
  const automatic = valid ? classifySleep({ startAt, endAt }, timeZone, night) : 'nap';
  const kind = chosen ?? automatic;

  const dirty =
    start !== first.start ||
    end !== first.end ||
    chosen !== first.kind ||
    note !== first.note ||
    wakings !== first.wakings;

  const submit = (): Submission => {
    const found: typeof errors = checkTimes({ startAt, endAt }, { now: Date.now(), birthAt });
    const data: RecordOf<'sleep'>['data']['wakings'] = {};
    for (const row of wakings) {
      const original = initial?.data.wakings[row.key];
      const from = resolveLocal(row.from, original?.startAt ?? null, timeZone);
      const to = resolveLocal(row.to, original?.endAt ?? null, timeZone);
      if (from === null || to === null || to <= from)
        found.wakings = 'Confira os despertares: o fim precisa vir depois do início.';
      else if (startAt !== null && endAt !== null && (from < startAt || to > endAt))
        found.wakings = 'Os despertares precisam estar dentro do período de sono.';
      else data[row.key] = { startAt: from, endAt: to };
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || startAt === null || endAt === null) return { ok: false };

    const clash = findOverlap({ startAt, endAt }, others, id);
    return {
      ok: true,
      warning: clash
        ? `Este horário coincide com outro sono, das ${formatTime(clash.startAt, timeZone)} às ${formatTime(clash.endAt, timeZone)}.`
        : isUnusuallyLong({ startAt, endAt }, kind)
          ? `São ${formatDuration(endAt - startAt)} seguidas. Os horários estão certos?`
          : null,
      save: () =>
        onSave({
          type: 'sleep',
          startAt,
          endAt,
          note: cleanNote(note),
          data: { kind, kindSource: chosen ? 'user' : 'auto', wakings: data },
        }),
    };
  };

  const change = (key: string, field: 'from' | 'to', value: string) =>
    setWakings((rows) => rows.map((r) => (r.key === key ? { ...r, [field]: value } : r)));

  return (
    <FormSheet
      title={title}
      dirty={dirty}
      onSubmit={submit}
      onDelete={onDelete}
      deleteLabel={deleteLabel}
      onClose={onClose}
    >
      {notice && <p className="text-muted">{notice}</p>}
      <DateTimeField label="Dormiu" value={start} onChange={setStart} error={errors.startAt} />
      <DateTimeField
        label="Acordou"
        value={end}
        onChange={setEnd}
        error={errors.endAt}
        {...(valid ? { hint: `Duração: ${formatDuration(endAt - startAt)}` } : {})}
      />
      <SegmentedControl label="Tipo" options={kinds} value={kind} onChange={setChosen} />
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1.5 font-semibold">Despertares (opcional)</legend>
        {wakings.map((row, index) => (
          <div key={row.key} className="flex items-end gap-2 rounded-2xl bg-sunken p-3">
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              <DateTimeField
                label={`Despertar ${index + 1}: acordou`}
                value={row.from}
                onChange={(value) => change(row.key, 'from', value)}
              />
              <DateTimeField
                label={`Despertar ${index + 1}: voltou a dormir`}
                value={row.to}
                onChange={(value) => change(row.key, 'to', value)}
              />
            </div>
            <IconButton
              label={`Remover despertar ${index + 1}`}
              icon={<Trash2 aria-hidden size={20} />}
              onClick={() => setWakings((rows) => rows.filter((r) => r.key !== row.key))}
            />
          </div>
        ))}
        {errors.wakings && (
          <p role="alert" className="text-sm text-danger">
            {errors.wakings}
          </p>
        )}
        {wakings.length < 50 && (
          <Button
            variant="secondary"
            onClick={() =>
              setWakings((rows) => [...rows, { key: crypto.randomUUID(), from: start, to: start }])
            }
          >
            <Plus aria-hidden size={18} />
            Adicionar despertar
          </Button>
        )}
      </fieldset>
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}

interface SleepTimerFormProps {
  startAt: number;
  kind: SleepKind;
  timeZone: string;
  birthAt: number;
  /** O início não pode passar do primeiro despertar já marcado. */
  latestStart: number;
  onSave: (startAt: number, kind: SleepKind) => void;
  onClose: () => void;
}

/** Ajuste do sono em andamento: a pessoa lembrou depois que o bebê dormiu. */
export function SleepTimerForm({
  startAt,
  kind: initialKind,
  timeZone,
  birthAt,
  latestStart,
  onSave,
  onClose,
}: SleepTimerFormProps) {
  const [first] = useState(() => toLocal(startAt, timeZone));
  const [start, setStart] = useState(first);
  const [kind, setKind] = useState(initialKind);
  const [error, setError] = useState<string>();
  const submit = (): Submission => {
    const at = resolveLocal(start, startAt, timeZone);
    const problem =
      checkTimes({ startAt: at }, { now: Date.now(), birthAt }).startAt ??
      (at !== null && at > latestStart
        ? 'O início precisa vir antes de agora e dos despertares já marcados.'
        : undefined);
    setError(problem);
    return problem || at === null ? { ok: false } : { ok: true, save: () => onSave(at, kind) };
  };
  return (
    <FormSheet
      title="Ajustar o sono"
      dirty={start !== first || kind !== initialKind}
      onSubmit={submit}
      onClose={onClose}
    >
      <DateTimeField label="Dormiu" value={start} onChange={setStart} error={error} />
      <SegmentedControl label="Tipo" options={kinds} value={kind} onChange={setKind} />
    </FormSheet>
  );
}
