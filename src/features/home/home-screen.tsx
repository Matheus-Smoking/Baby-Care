import { Baby, Droplets, Heart, Milk, Moon, Utensils } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { describe, plural } from '@/domain/events/describe';
import type { BabyEvent, EventType } from '@/domain/events/event';
import {
  asleepWithin,
  awakeSince,
  dayInterval,
  dayTotals,
  eventsOn,
  nextFeed,
  toDayMinutes,
} from '@/domain/events/summary';
import type { NursingTimer, SleepTimer } from '@/domain/events/event';
import { ageOn, correctedAgeOn, formatAge } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import { AWAKE_RANGE_SOURCE, awakeRange } from '@/domain/sleep/awake-range';
import { suggestKind } from '@/domain/sleep/sleep';
import { addDays, daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { formatDuration, formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card, StatTile } from '@/ui/card';
import { DayRing } from '@/ui/day-ring';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';
import { Timer } from '@/ui/timer';
import type { Tone } from '@/ui/tone';

export interface HomeActions {
  onSleep: () => void;
  onPastSleep: () => void;
  onNursing: () => void;
  onBottle: () => void;
  onDiaper: () => void;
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
  /** Cronômetros em andamento, montados por quem conhece cada módulo. */
  running: ReactNode;
  /** Quem registrou, quando há mais de uma pessoa na família. */
  authorOf: ((uid: string) => string) | null;
  /** `null` para quem só acompanha. */
  actions: HomeActions | null;
}

const looks: Record<EventType, { Icon: typeof Moon; tone: Tone }> = {
  sleep: { Icon: Moon, tone: 'sleep' },
  nursing: { Icon: Heart, tone: 'feeding' },
  bottle: { Icon: Milk, tone: 'feeding' },
  diaper: { Icon: Droplets, tone: 'diaper' },
};

export function HomeScreen(props: HomeScreenProps) {
  const { child, today, timeZone, avatar, events, unreadable, running, actions, authorOf } = props;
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

      {running}
      {actions && <Actions {...props} actions={actions} />}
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
  now,
  timeZone,
  sleepTimer,
  nursingTimer,
}: HomeScreenProps & { actions: HomeActions }) {
  const items = [
    {
      label: sleepTimer
        ? 'Dormindo'
        : suggestKind(now, timeZone) === 'night'
          ? 'Dormir à noite'
          : 'Dormiu',
      onClick: actions.onSleep,
      disabled: sleepTimer !== null,
      ...looks.sleep,
    },
    {
      label: nursingTimer ? 'Mamando' : 'Peito',
      onClick: actions.onNursing,
      disabled: nursingTimer !== null,
      ...looks.nursing,
    },
    { label: 'Mamadeira', onClick: actions.onBottle, disabled: false, ...looks.bottle },
    { label: 'Fralda', onClick: actions.onDiaper, disabled: false, ...looks.diaper },
  ];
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
      <Button variant="ghost" className="mt-1 w-full" onClick={actions.onPastSleep}>
        Registrar sono que já aconteceu
      </Button>
    </section>
  );
}

function Today({ child, today, now, timeZone, events, sleepTimer }: HomeScreenProps) {
  const totals = dayTotals(today, timeZone, events, sleepTimer, now);
  const segments = useMemo(() => {
    const day = dayInterval(today, timeZone);
    return asleepWithin(day, events, sleepTimer, now).map((part) => ({
      ...toDayMinutes(part, day, timeZone),
      tone: 'sleep' as const,
      kind: 'record' as const,
    }));
  }, [today, now, timeZone, events, sleepTimer]);
  const awake = awakeSince(events);
  const feeds = totals.nursings + totals.bottles;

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
        {!sleepTimer && <AwakeHint child={child} today={today} />}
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
            ]
              .filter(Boolean)
              .join(' · ') || 'Peito e mamadeira'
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

function AwakeHint({ child, today }: { child: Child; today: CivilDate }) {
  if (daysBetween(child.birthDate, today) < 0) return null;
  const corrected = correctedAgeOn(child, today);
  if (corrected.kind === 'before-due-date') return null;
  const age = corrected.kind === 'corrected' ? corrected.age : ageOn(child.birthDate, today);
  const range = awakeRange(age.months);
  if (!range) return null;
  return (
    <p className="mt-4 text-center text-sm text-muted">
      Nesta idade, é comum ficar acordado de {formatDuration(range.min)} a{' '}
      {formatDuration(range.max)} entre os sonos. É uma referência, não uma meta: observe os sinais
      de sono. Fonte:{' '}
      <a
        href={AWAKE_RANGE_SOURCE.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-12 min-w-12 items-center underline underline-offset-4"
      >
        {AWAKE_RANGE_SOURCE.name}
      </a>
    </p>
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
            const { Icon, tone } = looks[event.type];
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
