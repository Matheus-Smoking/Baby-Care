import { useState } from 'react';
import { siteLabels } from '@/domain/events/describe';
import {
  checkTimes,
  cleanNote,
  NOTE_MAX,
  siteSchema,
  TEMPERATURE_LIMITS,
  type BabyEvent,
  type RecordOf,
} from '@/domain/events/event';
import { parseDecimal } from '@/domain/events/names';
import { needsAttention } from '@/domain/health/health';
import { civilDateAt, type CivilDate } from '@/domain/time/civil-date';
import { resolveLocal, toLocal } from '@/domain/time/clock';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';
import { AttentionNotice } from './attention-notice';

const sites = siteSchema.options.map((value) => ({ value, label: siteLabels[value] }));

const toTenths = (text: string) => {
  const typed = parseDecimal(text);
  if (typed === null) return null;
  const tenths = Math.round(typed * 10);
  return tenths >= TEMPERATURE_LIMITS.min && tenths <= TEMPERATURE_LIMITS.max ? tenths : null;
};

interface TemperatureFormProps {
  initial: BabyEvent<'temperature'> | null;
  birthDate: CivilDate;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'temperature'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function TemperatureForm(props: TemperatureFormProps) {
  const { initial, birthDate, timeZone, birthAt, onSave, onDelete, onClose } = props;
  const [first] = useState(() => {
    const at = initial?.startAt ?? Date.now();
    return {
      at,
      when: toLocal(at, timeZone),
      value: initial ? String(initial.data.tenths / 10).replace('.', ',') : '',
      site: initial?.data.site ?? ('axillary' as const),
      note: initial?.note ?? '',
    };
  });
  const [when, setWhen] = useState(first.when);
  const [value, setValue] = useState(first.value);
  const [site, setSite] = useState(first.site);
  const [note, setNote] = useState(first.note);
  const [errors, setErrors] = useState<{ value?: string; when?: string }>({});

  const tenths = toTenths(value);
  const startAt = resolveLocal(when, first.at, timeZone);
  const attention =
    tenths !== null &&
    startAt !== null &&
    needsAttention(tenths, birthDate, civilDateAt(startAt, timeZone));

  const submit = (): Submission => {
    const problem = checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;
    setErrors({
      ...(tenths === null ? { value: 'Informe um valor entre 30 e 45 °C.' } : {}),
      ...(problem ? { when: problem } : {}),
    });
    if (tenths === null || problem || startAt === null) return { ok: false };
    return {
      ok: true,
      save: () =>
        onSave({
          type: 'temperature',
          startAt,
          endAt: null,
          note: cleanNote(note),
          data: { tenths, site },
        }),
    };
  };

  return (
    <FormSheet
      title={initial ? 'Editar temperatura' : 'Temperatura'}
      dirty={
        when !== first.when || value !== first.value || site !== first.site || note !== first.note
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <TextField
        label="Temperatura (°C)"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        error={errors.value}
        onChange={setValue}
      />
      {attention && <AttentionNotice />}
      <SegmentedControl
        label="Onde mediu"
        options={sites}
        value={site}
        onChange={setSite}
        columns={2}
      />
      <DateTimeField label="Horário" value={when} onChange={setWhen} error={errors.when} />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
