import { useState, type ReactNode } from 'react';
import { plural } from '@/domain/events/describe';
import {
  BED_LIMITS,
  buildRoutine,
  moveNap,
  NAP_LIMITS,
  outsideRange,
  WAKE_LIMITS,
  windowsOf,
  type PlannedNap,
  type Routine,
} from '@/domain/routine/routine';
import { clockOf, minuteOf, NAPS_LIMIT } from '@/domain/sleep/settings';
import { formatDuration, MINUTE } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { DayStrip } from '@/ui/day-strip';
import { TextField } from '@/ui/field';
import { Stepper } from '@/ui/stepper';

interface RoutineScreenProps {
  routine: Routine | null;
  /** Ponto de partida quando ainda não há plano. */
  suggested: { bed: number; naps: number };
  /** Faixa de tempo acordado usada na idade, em minutos. */
  range: { min: number; max: number } | null;
  editable: boolean;
  onSave: (routine: Routine | null) => void;
}

const NAP_MINUTES = 60;

export function RoutineScreen(props: RoutineScreenProps) {
  const { routine, editable } = props;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Rotina do dia</h1>
      <p className="text-muted">
        Um dia possível, planejado por vocês. É separado da previsão de sono, que segue os
        registros.
      </p>
      {editable ? (
        // Mudou em outro aparelho ou foi desfeito: recomeça do que está salvo.
        <Planner key={JSON.stringify(routine)} {...props} />
      ) : routine ? (
        <Plan routine={routine} range={props.range} />
      ) : (
        <p>A família ainda não montou uma rotina.</p>
      )}
    </div>
  );
}

function Planner({ routine, suggested, range, onSave }: RoutineScreenProps) {
  const [wake, setWake] = useState(clockOf(routine?.wake ?? 7 * 60));
  const [bed, setBed] = useState(clockOf(routine?.bed ?? suggested.bed));
  const [count, setCount] = useState(routine?.naps.length ?? suggested.naps);
  const [minutes, setMinutes] = useState(routine?.naps[0]?.minutes ?? NAP_MINUTES);
  const [plan, setPlan] = useState(routine);
  const [problem, setProblem] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ wake?: string; bed?: string }>({});

  const build = () => {
    const from = minuteOf(wake);
    const to = minuteOf(bed);
    const outside = (value: number | null, { min, max }: { min: number; max: number }) =>
      value === null || value < min || value > max
        ? `Escolha entre ${clockOf(min)} e ${clockOf(max)}.`
        : undefined;
    const wakeError = outside(from, WAKE_LIMITS);
    const bedError = outside(to, BED_LIMITS);
    setErrors({ ...(wakeError && { wake: wakeError }), ...(bedError && { bed: bedError }) });
    if (from === null || to === null || wakeError || bedError) return;
    const next = buildRoutine(from, to, count, minutes);
    setPlan(next);
    setProblem(
      next ? null : 'Não cabe no dia. Diminua as sonecas ou a duração, ou afaste os horários.',
    );
  };
  const move = (index: number, change: Partial<PlannedNap>) => {
    if (!plan) return;
    const next = moveNap(plan, index, change);
    if (next) setPlan(next);
    setProblem(next ? null : 'Assim um sono ficaria em cima do outro. O plano não mudou.');
  };

  return (
    <>
      <Card className="flex flex-col gap-4">
        <TextField
          type="time"
          label="Acordar"
          value={wake}
          error={errors.wake}
          onChange={setWake}
        />
        <TextField
          type="time"
          label="Dormir à noite"
          value={bed}
          error={errors.bed}
          onChange={setBed}
        />
        <Stepper
          label="Sonecas"
          unit="por dia"
          min={0}
          max={NAPS_LIMIT}
          step={1}
          value={count}
          onChange={setCount}
        />
        {count > 0 && (
          <Stepper
            label="Duração de cada uma"
            unit="min"
            {...NAP_LIMITS}
            step={5}
            value={minutes}
            onChange={setMinutes}
          />
        )}
        <Button variant="secondary" onClick={build}>
          Montar o dia
        </Button>
      </Card>
      {problem && (
        <p role="alert" className="rounded-2xl bg-sunken px-4 py-3">
          {problem}
        </p>
      )}
      {plan && (
        <>
          <Plan routine={plan} range={range} onMove={move} />
          <Button onClick={() => onSave(plan)}>Salvar rotina</Button>
        </>
      )}
      {routine && (
        <Button variant="ghost" className="text-danger" onClick={() => onSave(null)}>
          Apagar rotina
        </Button>
      )}
    </>
  );
}

interface PlanProps {
  routine: Routine;
  range: { min: number; max: number } | null;
  onMove?: (index: number, change: Partial<PlannedNap>) => void;
}

function Plan({ routine, range, onMove }: PlanProps) {
  const windows = windowsOf(routine);
  const outside = range ? outsideRange(routine, range).length : 0;
  const spans = [
    { start: 0, end: routine.wake },
    ...routine.naps.map(({ start, minutes }) => ({ start, end: start + minutes })),
    { start: routine.bed, end: 1440 },
  ].map((span) => ({ ...span, tone: 'sleep' as const }));
  const awake = (index: number) => (
    <li className="py-2 text-sm text-muted">
      Acordado por {formatDuration((windows[index] ?? 0) * MINUTE)}
    </li>
  );
  return (
    <Card>
      <section aria-label="Plano do dia" className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Plano do dia</h2>
        <DayStrip
          label={`Plano com ${plural(routine.naps.length, 'soneca', 'sonecas')}. Os horários estão na lista abaixo.`}
          spans={spans}
          marks={[]}
        />
        <ul className="flex flex-col">
          <Moment name="Acordar" at={routine.wake} />
          {awake(0)}
          {routine.naps.map((nap, index) => (
            <NapRow
              key={index}
              index={index}
              nap={nap}
              windowAfter={awake(index + 1)}
              onMove={onMove}
            />
          ))}
          <Moment name="Dormir à noite" at={routine.bed} />
        </ul>
        {outside > 0 && range && (
          <p className="text-sm">
            {plural(outside, 'intervalo acordado fica', 'intervalos acordados ficam')} fora da faixa
            usada para a idade, de {formatDuration(range.min * MINUTE)} a{' '}
            {formatDuration(range.max * MINUTE)}.
          </p>
        )}
      </section>
    </Card>
  );
}

const Moment = ({ name, at }: { name: string; at: number }) => (
  <li className="flex justify-between gap-3 font-semibold">
    <span>{name}</span>
    <span className="tabular-nums">{clockOf(at)}</span>
  </li>
);

interface NapRowProps {
  index: number;
  nap: PlannedNap;
  windowAfter: ReactNode;
  onMove: PlanProps['onMove'];
}

function NapRow({ index, nap, windowAfter, onMove }: NapRowProps) {
  const name = `Soneca ${index + 1}`;
  const change = (part: Partial<PlannedNap>) => () => onMove?.(index, part);
  const controls = [
    { label: 'Mais cedo', part: { start: nap.start - 15 } },
    { label: 'Mais tarde', part: { start: nap.start + 15 } },
    { label: 'Mais curta', part: { minutes: Math.max(NAP_LIMITS.min, nap.minutes - 15) } },
    { label: 'Mais longa', part: { minutes: Math.min(NAP_LIMITS.max, nap.minutes + 15) } },
  ];
  return (
    <>
      <li>
        <p className="flex justify-between gap-3 font-semibold">
          <span>{name}</span>
          <span className="tabular-nums">
            {clockOf(nap.start)} a {clockOf(nap.start + nap.minutes)}
          </span>
        </p>
        {onMove && (
          <div
            role="group"
            aria-label={`Ajustar ${name} em 15 minutos`}
            className="mt-1 grid grid-cols-2 gap-2"
          >
            {controls.map(({ label, part }) => (
              <Button key={label} variant="secondary" className="px-2" onClick={change(part)}>
                {label}
              </Button>
            ))}
          </div>
        )}
      </li>
      {windowAfter}
    </>
  );
}
