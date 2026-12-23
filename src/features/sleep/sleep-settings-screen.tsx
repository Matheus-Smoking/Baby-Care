import { useState, type FormEvent } from 'react';
import {
  AUTOMATIC,
  AWAKE_LIMITS,
  checkSettings,
  clockOf,
  DEFAULT_NIGHT,
  isAutomatic,
  minuteOf,
  NAPS_LIMIT,
  type SettingsErrors,
  type SleepSettings,
} from '@/domain/sleep/settings';
import type { Base } from '@/domain/sleep/prediction';
import { formatDuration, MINUTE } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';
import { Stepper } from '@/ui/stepper';
import { RangeSource } from './next-sleep-card';

const modes = [
  { value: 'auto', label: 'Automático' },
  { value: 'manual', label: 'Definir' },
] as const;
const adjustments = [
  { value: '-30', label: '−30' },
  { value: '-15', label: '−15' },
  { value: '0', label: 'Nada' },
  { value: '15', label: '+15' },
  { value: '30', label: '+30' },
] as const;
type Adjustment = (typeof adjustments)[number]['value'];

interface SleepSettingsScreenProps {
  settings: SleepSettings | null;
  /** Referência automática da idade. `null` fora das idades cobertas. */
  reference: Base | null;
  editable: boolean;
  onSave: (settings: SleepSettings | null) => void;
}

export function SleepSettingsScreen(props: SleepSettingsScreenProps) {
  const { settings, reference, editable, onSave } = props;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Ajustes de sono</h1>
      <p className="text-muted">
        {editable
          ? 'Valem para toda a família. O automático usa a idade e aprende com os registros.'
          : 'Você só acompanha. Quem cuida da criança pode mudar estes ajustes.'}
      </p>
      {/* Mudou em outro aparelho, ou foi desfeito: o formulário recomeça do que está salvo. */}
      <fieldset disabled={!editable} className="min-w-0">
        <legend className="sr-only">Ajustes de sono</legend>
        <SettingsForm
          key={JSON.stringify(settings)}
          initial={settings ?? AUTOMATIC}
          reference={reference}
          editable={editable}
          onSave={onSave}
        />
      </fieldset>
    </div>
  );
}

interface FormProps {
  initial: SleepSettings;
  reference: Base | null;
  editable: boolean;
  onSave: (settings: SleepSettings | null) => void;
}

function SettingsForm({ initial, reference, editable, onSave }: FormProps) {
  const [awake, setAwake] = useState(initial.awake);
  const [adjust, setAdjust] = useState(initial.adjust);
  const [naps, setNaps] = useState(initial.naps);
  const [night, setNight] = useState(
    initial.night && { start: clockOf(initial.night.start), end: clockOf(initial.night.end) },
  );
  const [errors, setErrors] = useState<SettingsErrors>({});

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: SleepSettings = {
      awake,
      adjust: awake ? 0 : adjust,
      naps,
      // Texto que não é horário vira -1, e a conferência recusa.
      night: night && { start: minuteOf(night.start) ?? -1, end: minuteOf(night.end) ?? -1 },
    };
    const found = checkSettings(next);
    setErrors(found);
    if (Object.keys(found).length === 0) onSave(isAutomatic(next) ? null : next);
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <SegmentedControl
          label="Tempo acordado"
          options={modes}
          value={awake ? 'manual' : 'auto'}
          onChange={(mode) =>
            setAwake(
              mode === 'auto'
                ? null
                : {
                    min: Math.round((reference?.min ?? 240 * MINUTE) / MINUTE),
                    max: Math.round((reference?.max ?? 360 * MINUTE) / MINUTE),
                  },
            )
          }
        />
        {awake ? (
          <>
            <Stepper
              label="Mínimo"
              unit="min"
              step={5}
              {...AWAKE_LIMITS}
              value={awake.min}
              onChange={(min) => setAwake({ ...awake, min })}
            />
            <Stepper
              label="Máximo"
              unit="min"
              step={5}
              {...AWAKE_LIMITS}
              value={awake.max}
              onChange={(max) => setAwake({ ...awake, max })}
            />
            <p className="text-sm text-muted">
              De {formatDuration(awake.min * MINUTE)} a {formatDuration(awake.max * MINUTE)}{' '}
              acordado. O histórico deixa de contar.
            </p>
            {errors.awake && (
              <p role="alert" className="text-sm text-danger">
                {errors.awake}
              </p>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              {reference ? (
                <>
                  Referência da idade: {formatDuration(reference.min)} a{' '}
                  {formatDuration(reference.max)}. <RangeSource base={reference} />
                </>
              ) : (
                'Não há referência para a idade atual. Defina os valores para receber estimativas.'
              )}
            </p>
            <SegmentedControl
              label="Somar ou tirar da estimativa (min)"
              options={adjustments}
              value={String(adjust) as Adjustment}
              onChange={(value) => setAdjust(Number(value))}
            />
          </>
        )}
      </Card>
      <Card className="flex flex-col gap-4">
        <SegmentedControl
          label="Sonecas por dia"
          options={modes}
          value={naps === null ? 'auto' : 'manual'}
          onChange={(mode) => setNaps(mode === 'auto' ? null : 3)}
        />
        {naps !== null && (
          <Stepper
            label="Quantidade"
            unit="sonecas"
            step={1}
            min={0}
            max={NAPS_LIMIT}
            value={naps}
            onChange={setNaps}
          />
        )}
      </Card>
      <Card className="flex flex-col gap-4">
        <SegmentedControl
          label="Período da noite"
          options={modes}
          value={night ? 'manual' : 'auto'}
          onChange={(mode) =>
            setNight(
              mode === 'auto'
                ? null
                : { start: clockOf(DEFAULT_NIGHT.start), end: clockOf(DEFAULT_NIGHT.end) },
            )
          }
        />
        {night ? (
          <>
            <TextField
              type="time"
              label="Começa"
              hint="Também é a hora de dormir usada na previsão"
              value={night.start}
              error={errors.nightStart}
              onChange={(start) => setNight({ ...night, start })}
            />
            <TextField
              type="time"
              label="Termina"
              value={night.end}
              error={errors.nightEnd}
              onChange={(end) => setNight({ ...night, end })}
            />
          </>
        ) : (
          <p className="text-sm text-muted">
            Das 19:00 às 07:00 para separar soneca de noite. A hora de dormir segue o costume
            registrado.
          </p>
        )}
      </Card>
      {editable && (
        <>
          <Button type="submit">Salvar</Button>
          {!isAutomatic(initial) && (
            <Button variant="ghost" onClick={() => onSave(null)}>
              Voltar tudo ao automático
            </Button>
          )}
        </>
      )}
    </form>
  );
}
