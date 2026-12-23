import { Droplet, Layers, Sprout } from 'lucide-react';
import { useState } from 'react';
import { colorLabels, consistencyLabels } from '@/domain/events/describe';
import {
  checkTimes,
  cleanNote,
  consistencySchema,
  NOTE_MAX,
  poopColorSchema,
  type Consistency,
  type PoopColor,
  type RecordOf,
} from '@/domain/events/event';
import { resolveLocal, toLocal } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Sheet } from '@/ui/dialog';
import { DateTimeField, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { SegmentedControl } from '@/ui/segmented-control';

type Content = 'pee' | 'poop' | 'both';
const contents = [
  { value: 'pee', label: 'Xixi' },
  { value: 'poop', label: 'Cocô' },
  { value: 'both', label: 'Ambos' },
] as const;
const icons = { pee: Droplet, poop: Sprout, both: Layers };

const none = { value: '' as const, label: 'Não informar' };
const colors = [none, ...poopColorSchema.options.map((v) => ({ value: v, label: colorLabels[v] }))];
const consistencies = [
  none,
  ...consistencySchema.options.map((v) => ({ value: v, label: consistencyLabels[v] })),
];

const build = (
  content: Content,
  startAt: number,
  color: PoopColor | '' = '',
  consistency: Consistency | '' = '',
  note = '',
): RecordOf<'diaper'> => {
  const poop = content !== 'pee';
  return {
    type: 'diaper',
    startAt,
    endAt: null,
    note: cleanNote(note),
    data: {
      pee: content !== 'poop',
      poop,
      // Cor e consistência são do cocô: trocar para "só xixi" as descarta.
      color: (poop && color) || null,
      consistency: (poop && consistency) || null,
    },
  };
};

interface QuickDiaperProps {
  onSave: (record: RecordOf<'diaper'>) => void;
  onDetails: () => void;
  onClose: () => void;
}

/** Caso comum em dois toques: abrir e escolher. */
export function QuickDiaper({ onSave, onDetails, onClose }: QuickDiaperProps) {
  const [done, setDone] = useState(false);
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Troca de fralda">
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          {contents.map(({ value, label }) => {
            const Icon = icons[value];
            return (
              <Button
                key={value}
                variant="secondary"
                className="min-h-20 flex-1 flex-col px-2"
                disabled={done}
                onClick={() => {
                  setDone(true);
                  onSave(build(value, Date.now()));
                  onClose();
                }}
              >
                <Icon aria-hidden size={22} className="text-diaper" />
                {label}
              </Button>
            );
          })}
        </div>
        <Button variant="ghost" onClick={onDetails}>
          Informar horário ou detalhes
        </Button>
      </div>
    </Sheet>
  );
}

interface DiaperFormProps {
  initial: RecordOf<'diaper'> | null;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'diaper'>) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function DiaperForm({
  initial,
  timeZone,
  birthAt,
  onSave,
  onDelete,
  onClose,
}: DiaperFormProps) {
  const [first] = useState(() => {
    const at = initial?.startAt ?? Date.now();
    const data = initial?.data;
    const content: Content = data?.poop ? (data.pee ? 'both' : 'poop') : 'pee';
    return {
      at,
      when: toLocal(at, timeZone),
      content,
      color: data?.color ?? ('' as const),
      consistency: data?.consistency ?? ('' as const),
      note: initial?.note ?? '',
    };
  });
  const [when, setWhen] = useState(first.when);
  const [content, setContent] = useState<Content>(first.content);
  const [color, setColor] = useState<PoopColor | ''>(first.color);
  const [consistency, setConsistency] = useState<Consistency | ''>(first.consistency);
  const [note, setNote] = useState(first.note);
  const [error, setError] = useState<string>();

  const submit = (): Submission => {
    const startAt = resolveLocal(when, first.at, timeZone);
    const problem = checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;
    setError(problem);
    if (problem || startAt === null) return { ok: false };
    return { ok: true, save: () => onSave(build(content, startAt, color, consistency, note)) };
  };

  return (
    <FormSheet
      title={initial ? 'Editar troca' : 'Troca de fralda'}
      dirty={
        when !== first.when ||
        content !== first.content ||
        color !== first.color ||
        consistency !== first.consistency ||
        note !== first.note
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      <SegmentedControl
        label="O que havia"
        options={contents}
        value={content}
        onChange={setContent}
      />
      <DateTimeField label="Horário" value={when} onChange={setWhen} error={error} />
      {content !== 'pee' && (
        <>
          <SegmentedControl
            label="Cor (opcional)"
            options={colors}
            value={color}
            onChange={setColor}
            columns={2}
          />
          <SegmentedControl
            label="Consistência (opcional)"
            options={consistencies}
            value={consistency}
            onChange={setConsistency}
            columns={2}
          />
        </>
      )}
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
