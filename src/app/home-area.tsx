import { Lightbulb } from 'lucide-react';
import { useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router';
import {
  observeEvents,
  observeHistory,
  observeTimers,
  type EventList,
  type RecordScope,
  type Timers,
} from '@/data/record-repository';
import { plural, typeLabels } from '@/domain/events/describe';
import { isType, type PlainTimer } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import { finishNursing, isUnusuallyLongNursing, sideTotals } from '@/domain/feeding/nursing';
import { HISTORY_DAYS, type PlannedSleep } from '@/domain/sleep/prediction';
import { nightOf } from '@/domain/sleep/settings';
import { finishSleep, isUnusuallyLong } from '@/domain/sleep/sleep';
import { addDays, type CivilDate } from '@/domain/time/civil-date';
import { DAY, HOUR, MINUTE, startOfDay } from '@/domain/time/clock';
import { PlainTimerCard } from '@/features/care/plain-timer';
import { NursingCard } from '@/features/feeding/nursing-card';
import { CloseDosesAlert } from '@/features/health/close-doses-alert';
import { HomeScreen } from '@/features/home/home-screen';
import { NextSleepCard } from '@/features/sleep/next-sleep-card';
import { SleepCard } from '@/features/sleep/sleep-card';
import { Button } from '@/ui/button';
import { NavList } from '@/ui/nav-list';
import { ErrorState, Skeleton } from '@/ui/states';
import { NotFound } from './error-pages';
import { recordActions } from './record-actions';
import {
  AdjustSleep,
  authorName,
  plainEnd,
  RecordSheets,
  ReviewTimer,
  type SheetProps,
} from './record-sheets';
import { setNightMode } from './theme';
import { useForecast } from './use-forecast';
import { useInsights } from './use-insights';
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
      (next, fail) => observeHistory({ familyId, childId }, oldest, since, 'previsao', next, fail),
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

const NONE: PlannedSleep[] = [];
/** Acima do limite, provavelmente esqueceram o cronômetro ligado. */
export const PLAIN = {
  tummyTime: { limit: HOUR, review: '/encerrar/brucos' },
  contraction: { limit: 10 * MINUTE, review: '/encerrar/contracao' },
};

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
  const { visible: insights } = useInsights(records, childId, today, timeZone);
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
  const { sleep, nursing, pumping, tummyTime, contraction, broken } = timers.value;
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

  const stopPlain = (type: 'tummyTime' | 'contraction', timer: PlainTimer) => () => {
    const { startAt } = timer;
    const endAt = plainEnd(timer);
    const { limit, review } = PLAIN[type];
    if (endAt - startAt > limit) open(review)();
    else actions.finishPlain(timer, { type, startAt, endAt, note: null, data: {} });
  };

  const running = (sleep ?? nursing ?? pumping ?? tummyTime ?? contraction ?? broken[0]) && (
    <div className="flex flex-col gap-3">
      {broken.map((timer) => (
        <div key={timer.kind} role="alert" className="rounded-card bg-sunken p-5">
          <p>
            O cronômetro de {typeLabels[timer.kind].toLowerCase()} está com dados inválidos e não
            pode ser lido.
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
      {pumping && (
        <PlainTimerCard
          kind="pumping"
          timer={pumping}
          {...{ timeZone, editable }}
          onFinish={open('/encerrar/ordenha')}
        />
      )}
      {tummyTime && (
        <PlainTimerCard
          kind="tummyTime"
          timer={tummyTime}
          {...{ timeZone, editable }}
          onFinish={stopPlain('tummyTime', tummyTime)}
        />
      )}
      {contraction && (
        <PlainTimerCard
          kind="contraction"
          timer={contraction}
          {...{ timeZone, editable }}
          onFinish={stopPlain('contraction', contraction)}
        />
      )}
    </div>
  );

  const sheets: SheetProps = {
    home: '/',
    place: scope,
    child,
    authorOf,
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
        busy={{ pumping: pumping !== null, tummyTime: tummyTime !== null }}
        running={running}
        alerts={
          <CloseDosesAlert
            medicines={list.filter(isType('medicine'))}
            since={now - DAY}
            authorOf={authorName(authorOf)}
            timeZone={timeZone}
          />
        }
        nextSleep={<NextSleepCard state={next} timeZone={timeZone} linked />}
        tip={
          insights.length > 0 && (
            <NavList
              label="Descobertas"
              links={[
                {
                  to: '/descobertas',
                  label: plural(insights.length, 'mudança na rotina', 'mudanças na rotina'),
                  Icon: Lightbulb,
                },
              ]}
            />
          )
        }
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
                onQuick: open('/novo/texto'),
                onNursing: open('/novo/peito'),
                onBottle: open('/novo/mamadeira'),
                onDiaper: open('/novo/fralda'),
                onSolids: open('/novo/refeicao'),
                onTemperature: open('/novo/temperatura'),
                onMedicine: open('/novo/remedio'),
                onMeasurement: open('/novo/medidas'),
                onPumping: open('/novo/ordenha'),
                onTummyTime: open('/novo/brucos'),
                onActivity: open('/novo/atividade'),
                onPotty: open('/novo/penico'),
                onOpen: (event) => open(`/registro/${event.id}`)(),
              }
            : null
        }
      />
      <RecordSheets {...sheets} editable={editable} />
      <Routes>
        <Route index element={null} />
        {['novo/:form', 'registro/:id'].map((path) => (
          <Route key={path} path={path} element={null} />
        ))}
        <Route path="ajustar/sono" element={guard(<AdjustSleep {...sheets} />)} />
        <Route path="encerrar/:kind" element={guard(<ReviewTimer {...sheets} />)} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
