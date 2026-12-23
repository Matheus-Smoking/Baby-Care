import { Baby, Droplets, Moon, PenLine, Utensils } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { describe, plural, typeLabels } from '@/domain/events/describe';
import type { BabyEvent, EventType } from '@/domain/events/event';
import {
  asleepWithin,
  awakeSince,
  dayInterval,
  dayTotals,
  eventsOn,
  feedCount,
  nextFeed,
  toDayMinutes,
} from '@/domain/events/summary';
import type { NursingTimer, SleepTimer } from '@/domain/events/event';
import { ageOn, correctedAgeOn, formatAge } from '@/domain/family/age';
import { DEFAULT_CARE } from '@/domain/family/care';
import type { Child } from '@/domain/family/child';
import type { PlannedSleep } from '@/domain/sleep/prediction';
import { nightOf } from '@/domain/sleep/settings';
import { suggestKind } from '@/domain/sleep/sleep';
import { addDays, daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { formatDuration, formatTime, type Interval } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card, StatTile } from '@/ui/card';
import { DayRing, type RingSegment } from '@/ui/day-ring';
import { recordLooks } from '@/ui/record-looks';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';
import { Timer } from '@/ui/timer';

export interface HomeActions {
  onSleep: () => void;
  onPastSleep: () => void;
  onQuick: () => void;
  onNursing: () => void;
  onBottle: () => void;
  onDiaper: () => void;
  onSolids: () => void;
  onTemperature: () => void;
  onMedicine: () => void;
  onMeasurement: () => void;
  onPumping: () => void;
  onTummyTime: () => void;
  onActivity: () => void;
  onPotty: () => void;
  onOpen: (event: BabyEvent) => void;
}

interface HomeScreenProps {
  child: Child;
  today: CivilDate;
  /** Relógio com precisão de minuto. */
  now: number;
  timeZone: string;
  avatar: ReactNode;
  events: readonly BabyEvent[];
  unreadable: number;
  sleepTimer: SleepTimer | null;
  nursingTimer: NursingTimer | null;
  /** Cronômetros simples ligados. */
  busy: { pumping: boolean; tummyTime: boolean };
  /** Cronômetros em andamento, montados por quem conhece cada módulo. */
  running: ReactNode;
  nextSleep: ReactNode;
  /** Mudanças percebidas na rotina, se houver. */
  tip: ReactNode;
  /** Avisos sobre remédios, no topo. */
  alerts: ReactNode;
  /** Sonos estimados para o resto do dia, só para o desenho. */
  planned: readonly PlannedSleep[];
  /** Quem registrou, quando há mais de uma pessoa na família. */
  authorOf: ((uid: string) => string) | null;
  /** `null` para quem só acompanha. */
  actions: HomeActions | null;
}

export function HomeScreen(props: HomeScreenProps) {
  const {
    child,
    today,
    timeZone,
    avatar,
    events,
    unreadable,
    running,
    alerts,
    nextSleep,
    tip,
    actions,
    authorOf,
  } = props;
  const corrected = correctedAgeOn(child, today);
  // O relógio do aparelho pode estar errado e apontar para antes do nascimento.
  const born = daysBetween(child.birthDate, today) >= 0;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        {avatar}
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-semibold tracking-tight">{child.name}</h1>
          <p className="text-muted">
            {born
              ? formatAge(ageOn(child.birthDate, today))
              : 'Confira a data do aparelho: ela é anterior ao nascimento.'}
          </p>
          {born && corrected.kind === 'corrected' && (
            <p className="text-sm text-muted">Idade corrigida: {formatAge(corrected.age)}</p>
          )}
          {born && corrected.kind === 'before-due-date' && (
            <p className="text-sm text-muted">
              A idade corrigida começa na data prevista do parto.
            </p>
          )}
        </div>
      </header>

      {alerts}
      {running}
      {actions && <Actions {...props} actions={actions} />}
      {nextSleep}
      {tip}
      <Today {...props} />

      {unreadable > 0 && (
        <p role="alert" className="rounded-2xl bg-sunken px-4 py-3">
          {plural(unreadable, 'registro não pôde ser lido', 'registros não puderam ser lidos')} e
          não entra nas contas. Atualize o aplicativo.
        </p>
      )}

      <DayList title="Hoje" date={today} {...{ timeZone, events, actions, authorOf }}>
        <EmptyState icon={<Baby size={32} />} title="Nenhum registro hoje">
          {actions
            ? 'Toque em um dos botões acima para começar.'
            : 'Quando a família registrar algo, aparece aqui.'}
        </EmptyState>
      </DayList>
      <DayList
        title="Ontem"
        date={addDays(today, -1)}
        {...{ timeZone, events, actions, authorOf }}
      />
    </div>
  );
}

function Actions({
  actions,
  child,
  now,
  timeZone,
  sleepTimer,
  nursingTimer,
  busy,
}: HomeScreenProps & { actions: HomeActions }) {
  const { hidden } = child.careSettings ?? DEFAULT_CARE;
  const visible = ({ type }: { type: EventType }) => !hidden.some((other) => other === type);
  const items = [
    {
      type: 'sleep' as const,
      label: sleepTimer
        ? 'Dormindo'
        : suggestKind(now, timeZone, nightOf(child.sleepSettings)) === 'night'
          ? 'Dormir à noite'
          : 'Dormiu',
      onClick: actions.onSleep,
      disabled: sleepTimer !== null,
    },
    {
      type: 'nursing' as const,
      label: nursingTimer ? 'Mamando' : 'Peito',
      onClick: actions.onNursing,
      disabled: nursingTimer !== null,
    },
    { type: 'bottle' as const, onClick: actions.onBottle },
    { type: 'diaper' as const, onClick: actions.onDiaper },
  ]
    .filter(visible)
    .map((item) => ({
      label: typeLabels[item.type],
      disabled: false,
      ...recordLooks[item.type],
      ...item,
    }));
  const others = [
    { type: 'solids' as const, onClick: actions.onSolids },
    { type: 'temperature' as const, onClick: actions.onTemperature },
    { type: 'medicine' as const, onClick: actions.onMedicine },
    { type: 'measurement' as const, onClick: actions.onMeasurement },
    { type: 'pumping' as const, onClick: actions.onPumping, disabled: busy.pumping },
    { type: 'tummyTime' as const, onClick: actions.onTummyTime, disabled: busy.tummyTime },
    { type: 'activity' as const, onClick: actions.onActivity },
    { type: 'potty' as const, onClick: actions.onPotty },
  ]
    .filter(visible)
    .map((item) => ({ label: typeLabels[item.type], ...recordLooks[item.type], ...item }));
  return (
    <section aria-label="Registrar">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map(({ label, onClick, disabled, Icon, tone }) => (
          <Button
            key={label}
            variant="secondary"
            className="min-h-20 flex-col rounded-card px-2"
            disabled={disabled}
            onClick={onClick}
          >
            <Icon aria-hidden size={24} style={{ color: `var(--${tone})` }} />
            {label}
          </Button>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {others.map(({ label, onClick, disabled = false, Icon, tone }) => (
          <Button
            key={label}
            variant="secondary"
            className="px-2"
            disabled={disabled}
            onClick={onClick}
          >
            <Icon aria-hidden size={20} style={{ color: `var(--${tone})` }} />
            {label}
          </Button>
        ))}
      </div>
      <Button variant="secondary" className="mt-2 w-full" onClick={actions.onQuick}>
        <PenLine aria-hidden size={20} />
        Escrever o que aconteceu
      </Button>
      <Button variant="ghost" className="mt-1 w-full" onClick={actions.onPastSleep}>
        Registrar sono que já aconteceu
      </Button>
    </section>
  );
}

function daySegments({
  today,
  now,
  timeZone,
  events,
  sleepTimer,
  planned,
}: Pick<
  HomeScreenProps,
  'today' | 'now' | 'timeZone' | 'events' | 'sleepTimer' | 'planned'
>): RingSegment[] {
  const day = dayInterval(today, timeZone);
  const recorded = asleepWithin(day, events, sleepTimer, now);
  // A noite estimada vai até o fim do dia no desenho.
  const estimated = planned
    .map(({ kind, startAt, endAt }) => ({ startAt, endAt: kind === 'night' ? day.endAt : endAt }))
    .filter(({ startAt }) => startAt > now && startAt < day.endAt);
  const draw = (kind: RingSegment['kind']) => (part: Interval) => ({
    ...toDayMinutes(part, day, timeZone),
    tone: 'sleep' as const,
    kind,
  });
  return [...recorded.map(draw('record')), ...estimated.map(draw('estimate'))];
}

function Today({ today, now, timeZone, events, sleepTimer, planned }: HomeScreenProps) {
  const totals = dayTotals(today, timeZone, events, sleepTimer, now);
  const segments = daySegments({ today, now, timeZone, events, sleepTimer, planned });
  const awake = awakeSince(events);
  const feeds = feedCount(totals);

  return (
    <section aria-labelledby="hoje-resumo" className="flex flex-col gap-3">
      <h2 id="hoje-resumo" className="text-xl font-semibold">
        Resumo de hoje
      </h2>
      <Card>
        <DayRing segments={segments} label={`Dormiu ${formatDuration(totals.asleep)} hoje.`}>
          {sleepTimer ? (
            <>
              <span className="text-sm text-muted">Dormindo há</span>
              <span className="text-3xl font-semibold">
                <Timer startAt={sleepTimer.startAt} label="Tempo dormindo, no resumo" />
              </span>
            </>
          ) : awake === null ? (
            <span className="text-muted">
              Registre um sono para ver há quanto tempo está acordado
            </span>
          ) : (
            <>
              <span className="text-sm text-muted">Acordado há</span>
              <span className="text-3xl font-semibold">{formatDuration(now - awake)}</span>
              <span className="text-sm text-muted">desde {formatTime(awake, timeZone)}</span>
            </>
          )}
        </DayRing>
      </Card>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatTile
          icon={<Moon size={18} />}
          tone="sleep"
          label="Sono"
          value={totals.asleep > 0 ? formatDuration(totals.asleep) : 'Sem registro'}
          detail={plural(totals.naps, 'soneca encerrada', 'sonecas encerradas')}
        />
        <StatTile
          icon={<Utensils size={18} />}
          tone="feeding"
          label="Alimentação"
          value={feeds > 0 ? plural(feeds, 'vez', 'vezes') : 'Sem registro'}
          detail={
            [
              totals.nursings > 0 && `peito ${formatDuration(totals.nursingTime)}`,
              totals.bottles > 0 && `mamadeira ${totals.bottleMl} ml`,
              totals.meals > 0 && plural(totals.meals, 'refeição', 'refeições'),
            ]
              .filter(Boolean)
              .join(' · ') || 'Peito, mamadeira e refeições'
          }
        />
        <StatTile
          icon={<Droplets size={18} />}
          tone="diaper"
          label="Fraldas"
          value={totals.changes > 0 ? plural(totals.changes, 'troca', 'trocas') : 'Sem registro'}
          detail={`${totals.pee} xixi · ${totals.poop} cocô`}
        />
      </div>
      <FeedEstimate events={events} now={now} timeZone={timeZone} />
    </section>
  );
}

function FeedEstimate({
  events,
  now,
  timeZone,
}: Pick<HomeScreenProps, 'events' | 'now' | 'timeZone'>) {
  const next = nextFeed(events, now);
  return (
    <Card>
      <h3 className="font-semibold">Próxima alimentação</h3>
      {next.kind === 'estimate' ? (
        <>
          <p className="mt-1 text-xl font-semibold">Por volta de {formatTime(next.at, timeZone)}</p>
          <p className="text-sm text-muted">
            Estimativa pelo intervalo típico recente, de {formatDuration(next.interval)}. Siga os
            sinais de fome.
          </p>
        </>
      ) : (
        <p className="mt-1 text-muted">
          {next.kind === 'learning'
            ? `Falta registrar ${plural(next.missing, 'alimentação', 'alimentações')} para estimar o horário.`
            : 'Faz tempo desde o último registro. A estimativa volta quando você registrar de novo.'}
        </p>
      )}
    </Card>
  );
}

interface DayListProps extends Pick<
  HomeScreenProps,
  'timeZone' | 'events' | 'actions' | 'authorOf'
> {
  title: string;
  date: CivilDate;
  /** O que mostrar no dia vazio; sem isto, a seção some. */
  children?: ReactNode;
}

function DayList({ title, date, timeZone, events, actions, authorOf, children }: DayListProps) {
  const items = useMemo(() => eventsOn(date, timeZone, events), [date, timeZone, events]);
  if (items.length === 0 && !children) return null;
  return (
    <section aria-label={`Registros de ${title.toLowerCase()}`}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {items.length === 0 ? (
        children
      ) : (
        <ul className="divide-y divide-line">
          {items.map((event) => {
            const { Icon, tone } = recordLooks[event.type];
            const { title: name, time, detail } = describe(event, timeZone);
            const author = authorOf && `por ${authorOf(event.createdBy)}`;
            return (
              <TimelineItem
                key={event.id}
                icon={<Icon size={22} />}
                tone={tone}
                title={name}
                time={time}
                detail={[detail, author].filter(Boolean).join(' · ')}
                onClick={actions ? () => actions.onOpen(event) : undefined}
              />
            );
          })}
        </ul>
      )}
    </section>
  );
}
