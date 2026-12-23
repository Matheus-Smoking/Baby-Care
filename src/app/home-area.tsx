import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import {
  observeEvents,
  observeHistory,
  observeTimers,
  type EventList,
  type RecordScope,
  type Timers,
} from '@/data/record-repository';
import { isType, type BabyEvent } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import {
  finishNursing,
  isUnusuallyLongNursing,
  sideTotals,
  suggestedSide,
} from '@/domain/feeding/nursing';
import { HISTORY_DAYS, type PlannedSleep } from '@/domain/sleep/prediction';
import { nightOf, type NightPeriod } from '@/domain/sleep/settings';
import { finishSleep, isUnusuallyLong, runningSleep } from '@/domain/sleep/sleep';
import { addDays, type CivilDate } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import { DiaperForm, QuickDiaper } from '@/features/diapers/diaper-form';
import { BottleForm } from '@/features/feeding/bottle-form';
import { NursingCard } from '@/features/feeding/nursing-card';
import { NursingForm } from '@/features/feeding/nursing-form';
import { StartNursing } from '@/features/feeding/start-nursing';
import { HomeScreen } from '@/features/home/home-screen';
import { NextSleepCard } from '@/features/sleep/next-sleep-card';
import { SleepCard } from '@/features/sleep/sleep-card';
import { SleepForm, SleepTimerForm } from '@/features/sleep/sleep-form';
import { Button } from '@/ui/button';
import { Sheet } from '@/ui/dialog';
import { ErrorState, Skeleton } from '@/ui/states';
import { NotFound } from './error-pages';
import { recordActions, type RecordActions } from './record-actions';
import { setNightMode } from './theme';
import { useFirst } from './use-first';
import { useForecast } from './use-forecast';
import { useMinute } from './use-now';
import { useObserved, type Observed, type Subscribe } from './use-observed';
import { useSave } from './use-save';

export interface Records {
  /** Dias anteriores a `events`, para a previsão e as médias de sono. */
  history: Observed<EventList>;
  events: Observed<EventList>;
  timers: Observed<Timers>;
}

/** Uma assinatura por sessão: trocar de tela não lê tudo de novo. */
export function useRecords(
  familyId: string,
  childId: string,
  timeZone: string,
  today: CivilDate,
): Records {
  // Hoje e ontem na tela, mais um dia para o sono que atravessou a meia-noite.
  const since = startOfDay(addDays(today, -2), timeZone);
  const events = useObserved(
    useCallback<Subscribe<EventList>>(
      (next, fail) => observeEvents({ familyId, childId }, since, next, fail),
      [familyId, childId, since],
    ),
  );
  // Dois dias além do necessário: o primeiro sono do período começa na véspera.
  const oldest = startOfDay(addDays(today, -HISTORY_DAYS - 2), timeZone);
  const history = useObserved(
    useCallback<Subscribe<EventList>>(
      (next, fail) => observeHistory({ familyId, childId }, oldest, since, next, fail),
      [familyId, childId, oldest, since],
    ),
  );
  const timers = useObserved(
    useCallback<Subscribe<Timers>>(
      (next, fail) => observeTimers({ familyId, childId }, next, fail),
      [familyId, childId],
    ),
  );
  return { history, events, timers };
}

/** Fecha o painel voltando na história; aberto direto pelo endereço, vai ao início. */
function useClose() {
  const navigate = useNavigate();
  return useCallback(() => {
    const { idx } = (window.history.state ?? {}) as { idx?: number };
    void (idx ? navigate(-1) : navigate('/', { replace: true }));
  }, [navigate]);
}

const NONE: PlannedSleep[] = [];

interface HomeAreaProps {
  scope: RecordScope;
  child: Child;
  today: CivilDate;
  avatar: ReactNode;
  editable: boolean;
  records: Records;
  authorOf: ((uid: string) => string) | null;
}

export function HomeArea(props: HomeAreaProps) {
  const { scope, child, today, avatar, editable, records, authorOf } = props;
  const { uid, familyId, childId, timeZone } = scope;
  const now = useMinute();
  const save = useSave();
  const navigate = useNavigate();
  const night = nightOf(child.sleepSettings);
  const { state: next } = useForecast(records, child, today, timeZone);
  const actions = useMemo(
    () => recordActions({ uid, familyId, childId, timeZone }, save, night),
    [uid, familyId, childId, timeZone, save, night],
  );
  const { events, timers } = records;
  const sleepingAtNight = timers.status === 'ready' && timers.value.sleep?.data.kind === 'night';
  useEffect(() => {
    setNightMode(sleepingAtNight);
    return () => setNightMode(false);
  }, [sleepingAtNight]);

  if (events.status === 'error' || timers.status === 'error') {
    return (
      <ErrorState
        title="Não foi possível carregar os registros"
        onRetry={() => {
          if (events.status === 'error') events.retry();
          if (timers.status === 'error') timers.retry();
        }}
      >
        Confira a internet e tente de novo.
      </ErrorState>
    );
  }
  if (events.status === 'loading' || timers.status === 'loading')
    return <Skeleton label="Abrindo os registros" />;

  const list = events.value.events;
  const { sleep, nursing, broken } = timers.value;
  const open = (path: string) => () => void navigate(path, { preventScrollReset: true });

  const wakeUp = () => {
    if (!sleep) return;
    const result = finishSleep(sleep, Date.now(), timeZone, night);
    if (!result) actions.discard('sleep', sleep);
    else if (isUnusuallyLong(result, result.data.kind)) open('/encerrar/sono')();
    else actions.finishSleep(sleep, { type: 'sleep', note: null, ...result });
  };
  const stopNursing = () => {
    if (!nursing) return;
    const result = finishNursing(nursing.data.segments, Date.now());
    if (!result) actions.discard('nursing', nursing);
    else if (isUnusuallyLongNursing(sideTotals(result.data.segments).total))
      open('/encerrar/peito')();
    else actions.finishNursing(nursing, { type: 'nursing', note: null, ...result });
  };

  const running = (sleep ?? nursing ?? broken[0]) && (
    <div className="flex flex-col gap-3">
      {broken.map((timer) => (
        <div key={timer.kind} role="alert" className="rounded-card bg-sunken p-5">
          <p>
            O cronômetro de {timer.kind === 'sleep' ? 'sono' : 'mamada'} está com dados inválidos e
            não pode ser lido.
          </p>
          {editable && (
            <Button
              variant="secondary"
              className="mt-3 bg-raised"
              onClick={() => actions.discard(timer.kind, timer)}
            >
              Descartar cronômetro
            </Button>
          )}
        </div>
      ))}
      {sleep && (
        <SleepCard
          timer={sleep}
          timeZone={timeZone}
          editable={editable}
          onWakeUp={wakeUp}
          onWaking={() => actions.startWaking(sleep)}
          onBackToSleep={() => actions.endWaking(sleep)}
          onAdjust={open('/ajustar/sono')}
        />
      )}
      {nursing && (
        <NursingCard
          timer={nursing}
          timeZone={timeZone}
          editable={editable}
          onSide={(side) => actions.nurseOn(nursing, side)}
          onPause={() => actions.pauseNursing(nursing)}
          onFinish={stopNursing}
        />
      )}
    </div>
  );

  const sheets: SheetProps = {
    actions,
    night,
    events: list,
    timers: timers.value,
    timeZone,
    birthAt: startOfDay(child.birthDate, timeZone),
  };
  const guard = (sheet: ReactNode) => (editable ? sheet : <Navigate to="/" replace />);
  return (
    <>
      <HomeScreen
        child={child}
        today={today}
        now={now}
        timeZone={timeZone}
        avatar={avatar}
        events={list}
        unreadable={events.value.unreadable}
        sleepTimer={sleep}
        nursingTimer={nursing}
        running={running}
        nextSleep={<NextSleepCard state={next} timeZone={timeZone} linked />}
        planned={
          next.status === 'ready' && next.forecast.kind === 'estimate' && !next.forecast.late
            ? next.forecast.plan.sleeps
            : NONE
        }
        authorOf={authorOf}
        actions={
          editable
            ? {
                onSleep: actions.startSleep,
                onPastSleep: open('/novo/sono'),
                onNursing: open('/novo/peito'),
                onBottle: open('/novo/mamadeira'),
                onDiaper: open('/novo/fralda'),
                onOpen: (event) => open(`/registro/${event.id}`)(),
              }
            : null
        }
      />
      <Routes>
        <Route index element={null} />
        <Route path="novo/:form" element={guard(<NewRecord {...sheets} />)} />
        <Route path="registro/:id" element={guard(<EditRecord {...sheets} />)} />
        <Route path="ajustar/sono" element={guard(<AdjustSleep {...sheets} />)} />
        <Route path="encerrar/:kind" element={guard(<ReviewTimer {...sheets} />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}

interface SheetProps {
  night: NightPeriod;
  actions: RecordActions;
  events: readonly BabyEvent[];
  timers: Timers;
  timeZone: string;
  birthAt: number;
}

/** Sonos com que um novo registro pode coincidir, inclusive o que está em andamento. */
function sleepsOf(events: readonly BabyEvent[], { sleep }: Timers): BabyEvent<'sleep'>[] {
  const recorded = events.filter(isType('sleep'));
  if (!sleep) return recorded;
  const { startAt, endAt } = runningSleep(sleep, Date.now());
  const { eventId: id, createdBy, createdAt } = sleep;
  const data = { kind: sleep.data.kind, kindSource: sleep.data.kindSource, wakings: {} };
  return [
    ...recorded,
    { type: 'sleep', id, createdBy, createdAt, note: null, startAt, endAt, data },
  ];
}

function NewRecord({ actions, night, events, timers, timeZone, birthAt }: SheetProps) {
  const { form } = useParams();
  const navigate = useNavigate();
  const onClose = useClose();
  const swap = (path: string) => () =>
    void navigate(path, { replace: true, preventScrollReset: true });
  const suggested = suggestedSide(events.find(isType('nursing'))?.data.segments);
  const common = { initial: null, timeZone, birthAt, onSave: actions.add, onClose };
  switch (form) {
    case 'sono':
      return (
        <SleepForm
          {...common}
          night={night}
          title="Registrar sono"
          others={sleepsOf(events, timers)}
        />
      );
    case 'peito':
      return (
        <StartNursing
          suggested={suggested}
          onStart={(side) => {
            if (!timers.nursing) actions.startNursing(side);
            onClose();
          }}
          onManual={swap('/novo/mamada')}
          onClose={onClose}
        />
      );
    case 'mamada':
      return <NursingForm {...common} title="Registrar mamada" suggested={suggested} />;
    case 'mamadeira':
      return <BottleForm {...common} events={events} last={events.find(isType('bottle'))} />;
    case 'fralda':
      return <QuickDiaper onSave={actions.add} onDetails={swap('/novo/troca')} onClose={onClose} />;
    case 'troca':
      return <DiaperForm {...common} />;
    default:
      return <Navigate to="/" replace />;
  }
}

function EditRecord({ actions, night, events, timers, timeZone, birthAt }: SheetProps) {
  const { id } = useParams();
  const onClose = useClose();
  const event = useFirst(() => events.find((e) => e.id === id));
  if (!event) {
    return (
      <Sheet
        open
        onOpenChange={onClose}
        title="Registro não encontrado"
        description="Ele pode ter sido excluído ou ser anterior a ontem."
      >
        {null}
      </Sheet>
    );
  }
  const common = {
    timeZone,
    birthAt,
    onSave: (record: Parameters<RecordActions['update']>[1]) => actions.update(event, record),
    onDelete: () => actions.remove(event),
    onClose,
  };
  switch (event.type) {
    case 'sleep':
      return (
        <SleepForm
          {...common}
          night={night}
          title="Editar sono"
          initial={event}
          id={event.id}
          others={sleepsOf(events, timers)}
        />
      );
    case 'nursing':
      return <NursingForm {...common} title="Editar mamada" initial={event} suggested={null} />;
    case 'bottle':
      return <BottleForm {...common} initial={event} last={undefined} events={events} />;
    case 'diaper':
      return <DiaperForm {...common} initial={event} />;
  }
}

function AdjustSleep({ actions, timers, timeZone, birthAt }: SheetProps) {
  const onClose = useClose();
  const timer = useFirst(() => timers.sleep);
  if (!timer) return <Navigate to="/" replace />;
  const wakings = Object.values(timer.data.wakings).map((w) => w.startAt);
  return (
    <SleepTimerForm
      startAt={timer.startAt}
      kind={timer.data.kind}
      timeZone={timeZone}
      birthAt={birthAt}
      latestStart={Math.min(...wakings, Infinity)}
      onSave={(startAt, kind) => actions.adjustSleep(timers.sleep ?? timer, startAt, kind)}
      onClose={onClose}
    />
  );
}

const REVIEW = 'O cronômetro ficou ligado por bastante tempo. Confira os horários antes de salvar.';

function ReviewTimer({ actions, night, events, timers, timeZone, birthAt }: SheetProps) {
  const { kind } = useParams();
  const onClose = useClose();
  const { sleep, nursing } = timers;
  const first = useFirst(() =>
    kind === 'sono' && sleep
      ? { timer: sleep, result: finishSleep(sleep, Date.now(), timeZone, night) }
      : null,
  );
  const firstNursing = useFirst(() =>
    kind === 'peito' && nursing
      ? { timer: nursing, result: finishNursing(nursing.data.segments, Date.now()) }
      : null,
  );
  const common = { timeZone, birthAt, notice: REVIEW, deleteLabel: 'Descartar', onClose };
  if (first?.result) {
    const { timer, result } = first;
    return (
      <SleepForm
        {...common}
        night={night}
        title="Conferir sono"
        initial={{ type: 'sleep', note: null, ...result }}
        id={timer.eventId}
        others={sleepsOf(events, timers)}
        onSave={(record) => actions.finishSleep(timer, record)}
        onDelete={() => actions.discard('sleep', timer)}
      />
    );
  }
  if (firstNursing?.result) {
    const { timer, result } = firstNursing;
    return (
      <NursingForm
        {...common}
        title="Conferir mamada"
        initial={{ type: 'nursing', note: null, ...result }}
        suggested={null}
        onSave={(record) => actions.finishNursing(timer, record)}
        onDelete={() => actions.discard('nursing', timer)}
      />
    );
  }
  return <Navigate to="/" replace />;
}
