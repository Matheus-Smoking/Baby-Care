import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { checkTimes, cleanNote, NOTE_MAX, type RecordOf, type Side } from '@/domain/events/event';
import {
  fromRows,
  isUnusuallyLongNursing,
  otherSide,
  sideTotals,
  toRows,
  type SegmentRow,
} from '@/domain/feeding/nursing';
import { formatDuration, MINUTE, resolveLocal, toLocal } from '@/domain/time/clock';
import { Button, IconButton } from '@/ui/button';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';
import { Stepper } from '@/ui/stepper';

const sides = [
  { value: 'left', label: 'Esquerdo' },
  { value: 'right', label: 'Direito' },
] as const;
const DEFAULT_MINUTES = 10;

interface NursingFormProps {
  initial: RecordOf<'nursing'> | null;
  title: string;
  notice?: string;
  suggested: Side | null;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'nursing'>) => void;
  onDelete?: (() => void) | undefined;
  deleteLabel?: string | undefined;
  onClose: () => void;
}

const currentTime = () => Date.now();

const newRow = (side: Side): SegmentRow => ({
  key: crypto.randomUUID(),
  side,
  minutes: DEFAULT_MINUTES,
  exact: null,
  gap: 0,
});

export function NursingForm({
  initial,
  title,
  notice,
  suggested,
  timeZone,
  birthAt,
  onSave,
  onDelete,
  deleteLabel,
  onClose,
}: NursingFormProps) {
  const [first] = useState(() => ({
    start: toLocal(initial?.startAt ?? Date.now() - DEFAULT_MINUTES * MINUTE, timeZone),
    rows: initial ? toRows(initial.data.segments) : [newRow(suggested ?? 'left')],
    note: initial?.note ?? '',
  }));
  const [start, setStart] = useState(first.start);
  const [rows, setRows] = useState(first.rows);
  const [note, setNote] = useState(first.note);
  const [error, setError] = useState<string>();

  const startAt = resolveLocal(start, initial?.startAt ?? null, timeZone);
  const { total } = sideTotals(fromRows(startAt ?? 0, rows));
  const change = (key: string, changes: Partial<SegmentRow>) =>
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...changes } : row)));

  const submit = (): Submission => {
    const segments = fromRows(startAt ?? 0, rows);
    const endAt = segments.at(-1)?.endAt ?? null;
    const found = checkTimes({ startAt, endAt }, { now: currentTime(), birthAt });
    setError(
      found.startAt ??
        (found.endAt && 'Com essa duração, a mamada terminaria no futuro. Confira o início.'),
    );
    if (found.startAt || found.endAt || startAt === null || endAt === null) return { ok: false };
    return {
      ok: true,
      warning: isUnusuallyLongNursing(total)
        ? `São ${formatDuration(total)} mamando. As durações estão certas?`
        : null,
      save: () =>
        onSave({ type: 'nursing', startAt, endAt, note: cleanNote(note), data: { segments } }),
    };
  };

  return (
    <FormSheet
      title={title}
      dirty={start !== first.start || rows !== first.rows || note !== first.note}
      onSubmit={submit}
      onDelete={onDelete}
      deleteLabel={deleteLabel}
      onClose={onClose}
    >
      {notice && <p className="text-muted">{notice}</p>}
      <DateTimeField label="Início" value={start} onChange={setStart} error={error} />
      {rows.map((row, index) => (
        <div key={row.key} className="flex flex-col gap-3 rounded-2xl border border-line p-3">
          <SegmentedControl
            label={`Lado ${index + 1}`}
            options={sides}
            value={row.side}
            onChange={(side) => change(row.key, { side })}
          />
          <Stepper
            label={`Duração ${index + 1}`}
            value={row.minutes}
            onChange={(minutes) => change(row.key, { minutes })}
            min={1}
            max={180}
            step={1}
            unit="min"
          />
          {rows.length > 1 && (
            <IconButton
              label={`Remover lado ${index + 1}`}
              icon={<Trash2 aria-hidden size={20} />}
              onClick={() => setRows((all) => all.filter((r) => r.key !== row.key))}
            />
          )}
        </div>
      ))}
      {rows.length < 100 && (
        <Button
          variant="secondary"
          onClick={() => setRows((all) => [...all, newRow(otherSide(all.at(-1)?.side ?? 'right'))])}
        >
          <Plus aria-hidden size={18} />
          Adicionar outro lado
        </Button>
      )}
      <p className="text-muted">Total: {formatDuration(total)}</p>
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
