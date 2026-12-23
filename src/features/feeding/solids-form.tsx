import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { acceptanceLabels, symptomLabels } from '@/domain/events/describe';
import {
  acceptanceSchema,
  checkTimes,
  cleanNote,
  FOOD_NAME_MAX,
  MAX_FOODS,
  NOTE_MAX,
  symptomSchema,
  type Acceptance,
  type BabyEvent,
  type RecordOf,
  type Symptom,
} from '@/domain/events/event';
import { ageOn } from '@/domain/family/age';
import { isSevere, SOLIDS_SOURCES } from '@/domain/feeding/foods';
import { civilDateAt, daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { resolveLocal, toLocal } from '@/domain/time/clock';
import { Button, IconButton } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { DateTimeField, Field, inputClass, TextField } from '@/ui/field';
import { FormSheet, type Submission } from '@/ui/form-sheet';
import { PhotoField } from '@/ui/photo-field';
import { SourceLink, Sources } from '@/ui/source-link';

interface Row {
  key: number;
  name: string;
  acceptance: Acceptance | '';
}
const summary = (rows: readonly Row[], symptoms: readonly Symptom[]) =>
  JSON.stringify([rows.map(({ name, acceptance }) => [name, acceptance]), [...symptoms].sort()]);

interface SolidsFormProps {
  initial: BabyEvent<'solids'> | null;
  photo: string | null;
  /** Alimentos já registrados, para completar enquanto digita. */
  known: readonly string[];
  birthDate: CivilDate;
  timeZone: string;
  birthAt: number;
  onSave: (record: RecordOf<'solids'>, photo: string | null) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

export function SolidsForm(props: SolidsFormProps) {
  const { initial, known, birthDate, timeZone, birthAt, onSave, onDelete, onClose } = props;
  const [first] = useState(() => {
    const at = initial?.startAt ?? Date.now();
    const rows: Row[] = initial?.data.foods.map((food, key) => ({
      key,
      name: food.name,
      acceptance: food.acceptance ?? '',
    })) ?? [{ key: 0, name: '', acceptance: '' }];
    return {
      at,
      when: toLocal(at, timeZone),
      rows,
      symptoms: initial?.data.symptoms ?? [],
      note: initial?.note ?? '',
      photo: props.photo,
    };
  });
  const [when, setWhen] = useState(first.when);
  const [rows, setRows] = useState(first.rows);
  const [symptoms, setSymptoms] = useState(first.symptoms);
  const [note, setNote] = useState(first.note);
  const [photo, setPhoto] = useState(first.photo);
  const [errors, setErrors] = useState<{ foods?: string; when?: string }>({});

  const startAt = resolveLocal(when, first.at, timeZone);
  const date = startAt === null ? null : civilDateAt(startAt, timeZone);
  const early =
    date !== null && daysBetween(birthDate, date) >= 0 && ageOn(birthDate, date).months < 6;
  const change = (key: number, part: Partial<Row>) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, ...part } : row)));

  const submit = (): Submission => {
    const foods = rows
      .filter(({ name }) => name.trim())
      .map(({ name, acceptance }) => ({ name: name.trim(), acceptance: acceptance || null }));
    const problem = checkTimes({ startAt }, { now: Date.now(), birthAt }).startAt;
    setErrors({
      ...(foods.length === 0 ? { foods: 'Escreva pelo menos um alimento.' } : {}),
      ...(problem ? { when: problem } : {}),
    });
    if (foods.length === 0 || problem || startAt === null) return { ok: false };
    return {
      ok: true,
      save: () =>
        onSave(
          {
            type: 'solids',
            startAt,
            endAt: null,
            note: cleanNote(note),
            data: { foods, symptoms, photo: photo !== null },
          },
          photo,
        ),
    };
  };

  return (
    <FormSheet
      title={initial ? 'Editar refeição' : 'Refeição'}
      dirty={
        when !== first.when ||
        note !== first.note ||
        photo !== first.photo ||
        summary(rows, symptoms) !== summary(first.rows, first.symptoms)
      }
      onSubmit={submit}
      onDelete={onDelete}
      onClose={onClose}
    >
      {early && (
        <p className="rounded-2xl bg-sunken px-4 py-3">
          Antes dos 6 meses, converse com o pediatra sobre oferecer alimentos. Até lá, o Ministério
          da Saúde recomenda só o leite materno.
          <Sources>
            <SourceLink {...SOLIDS_SOURCES.start} />
          </Sources>
        </p>
      )}
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1.5 font-semibold">O que comeu</legend>
        {rows.map(({ key, name, acceptance }, index) => (
          <div key={key} className="flex flex-col gap-2 rounded-2xl border border-line p-3">
            <TextField
              label={`Alimento ${index + 1}`}
              value={name}
              maxLength={FOOD_NAME_MAX}
              autoComplete="off"
              list="alimentos"
              error={index === 0 ? errors.foods : undefined}
              onChange={(value) => change(key, { name: value })}
            />
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Field label={`Aceitação do alimento ${index + 1} (opcional)`}>
                  {(control) => (
                    <select
                      {...control}
                      value={acceptance}
                      onChange={(e) =>
                        change(key, {
                          acceptance: acceptanceSchema.safeParse(e.target.value).data ?? '',
                        })
                      }
                      className={inputClass}
                    >
                      <option value="">Não informar</option>
                      {acceptanceSchema.options.map((value) => (
                        <option key={value} value={value}>
                          {acceptanceLabels[value]}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
              </div>
              {rows.length > 1 && (
                <IconButton
                  label={`Tirar alimento ${index + 1}`}
                  icon={<Trash2 aria-hidden />}
                  onClick={() => setRows(rows.filter((row) => row.key !== key))}
                />
              )}
            </div>
          </div>
        ))}
        {rows.length < MAX_FOODS && (
          <Button
            variant="secondary"
            onClick={() =>
              setRows([
                ...rows,
                { key: Math.max(...rows.map((r) => r.key)) + 1, name: '', acceptance: '' },
              ])
            }
          >
            <Plus aria-hidden size={20} />
            Outro alimento
          </Button>
        )}
      </fieldset>
      <datalist id="alimentos">
        {known.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <DateTimeField label="Horário" value={when} onChange={setWhen} error={errors.when} />
      <details open={symptoms.length > 0 || undefined}>
        <summary className="flex min-h-12 cursor-pointer items-center font-semibold">
          Percebeu algum sintoma?
        </summary>
        <p className="text-sm text-muted">
          Anotar um sintoma não quer dizer que é alergia. Quem avalia é o pediatra.
        </p>
        {symptomSchema.options.map((symptom) => (
          <Checkbox
            key={symptom}
            checked={symptoms.includes(symptom)}
            onChange={(checked) =>
              setSymptoms(
                checked ? [...symptoms, symptom] : symptoms.filter((other) => other !== symptom),
              )
            }
          >
            {symptomLabels[symptom]}
          </Checkbox>
        ))}
      </details>
      {isSevere(symptoms) && (
        <p role="alert" className="rounded-2xl border-2 border-danger px-4 py-3">
          <strong>Isso pode ser uma emergência: ligue 192 agora.</strong> Não espere para salvar.
          <Sources>
            <SourceLink {...SOLIDS_SOURCES.severe} />
            <SourceLink {...SOLIDS_SOURCES.emergency} />
          </Sources>
        </p>
      )}
      <PhotoField label="Foto da refeição (opcional)" photo={photo} onChange={setPhoto} />
      <TextField
        label="Observação (opcional)"
        value={note}
        maxLength={NOTE_MAX}
        onChange={setNote}
      />
    </FormSheet>
  );
}
