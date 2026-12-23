import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { describe, eventTypes, plural, typeLabels } from '@/domain/events/describe';
import type { BabyEvent, EventType, SleepTimer } from '@/domain/events/event';
import {
  asleepWithin,
  dayInterval,
  dayTotals,
  feedCount,
  toDayMinutes,
} from '@/domain/events/summary';
import { dayEntries, type DayEntry } from '@/domain/events/timeline';
import { isCivilDate, type CivilDate } from '@/domain/time/civil-date';
import { formatDuration, minuteOfDay } from '@/domain/time/clock';
import {
  datesOf,
  longDate,
  periodLabel,
  shift,
  weekday,
  type Period,
  type PeriodKind,
} from '@/domain/time/period';
import { Button, IconButton } from '@/ui/button';
import { Card } from '@/ui/card';
import { DayStrip } from '@/ui/day-strip';
import { TextField } from '@/ui/field';
import { recordLooks } from '@/ui/record-looks';
import { SegmentedControl } from '@/ui/segmented-control';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';
import { cx } from '@/ui/tone';

const kinds = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
] as const satisfies readonly { value: PeriodKind; label: string }[];

export interface HistoryFilters {
  kind: PeriodKind;
  date: CivilDate;
  /** Vazio: todos. */
  types: readonly EventType[];
}

interface HistoryScreenProps {
  filters: HistoryFilters;
  period: Period;
  today: CivilDate;
  now: number;
  timeZone: string;
  onFilters: (change: Partial<HistoryFilters>) => void;
  /** `null` enquanto carrega; então aparece `status`. */
  events: readonly BabyEvent[] | null;
  status: ReactNode;
  sleepTimer: SleepTimer | null;
  /** Primeiro dia já carregado por inteiro. `null`: todos. */
  loadedSince: CivilDate | null;
  onMore: () => void;
  authorOf: ((uid: string) => string) | null;
  onOpen: ((event: BabyEvent) => void) | null;
}

export function HistoryScreen(props: HistoryScreenProps) {
  const { filters, period, today, timeZone, onFilters, events, status, loadedSince } = props;
  const { kind, date, types } = filters;
  const dates = datesOf(period).filter((d) => d <= today);
  const loaded = loadedSince ? dates.filter((d) => d >= loadedSince) : dates;
  const days = events
    ? loaded.map((d) => ({ date: d, entries: dayEntries(d, timeZone, events, types) })).reverse()
    : [];
  const filled = days.filter(({ entries }) => entries.length > 0);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-5">
      <h1 className="text-3xl font-semibold tracking-tight">Histórico</h1>
      <SegmentedControl
        label="Mostrar por"
        options={kinds}
        value={kind}
        onChange={(value) => onFilters({ kind: value })}
      />
      <div className="flex items-center gap-2">
        <IconButton
          label="Período anterior"
          icon={<ChevronLeft aria-hidden />}
          onClick={() => onFilters({ date: shift(period, -1) })}
        />
        <p aria-live="polite" className="flex-1 text-center font-semibold first-letter:uppercase">
          {periodLabel(period)}
        </p>
        <IconButton
          label="Próximo período"
          icon={<ChevronRight aria-hidden />}
          disabled={period.last >= today}
          onClick={() => onFilters({ date: shift(period, 1) })}
        />
      </div>
      <TextField
        label="Ir para a data"
        type="date"
        value={date}
        max={today}
        onChange={(value) => isCivilDate(value) && value <= today && onFilters({ date: value })}
      />
      <TypeFilter types={types} onChange={(next) => onFilters({ types: next })} />
      {kind === 'month' && events && (
        <Calendar
          period={period}
          today={today}
          counts={new Map(days.map((d) => [d.date, d.entries.length]))}
          onPick={(picked) => onFilters({ kind: 'day', date: picked })}
        />
      )}
      {status}
      {events && (
        <>
          {filled.map((day) => (
            <Day key={day.date} {...props} events={events} {...day} />
          ))}
          {filled.length === 0 && !loadedSince && (
            <EmptyState icon={<CalendarDays size={32} />} title="Nenhum registro neste período">
              {types.length > 0
                ? 'Tire os filtros ou escolha outra data.'
                : 'Escolha outra data para ver mais.'}
            </EmptyState>
          )}
          {loadedSince && (
            <Button variant="secondary" onClick={props.onMore}>
              Carregar dias anteriores
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function TypeFilter({
  types,
  onChange,
}: {
  types: readonly EventType[];
  onChange: (types: EventType[]) => void;
}) {
  const chip = (label: string, pressed: boolean, onClick: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cx(
        'min-h-12 rounded-2xl border px-4',
        pressed ? 'border-accent bg-raised font-semibold text-accent' : 'border-line text-muted',
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Filtrar por tipo" className="flex flex-wrap gap-2">
      {chip('Tudo', types.length === 0, () => onChange([]))}
      {eventTypes.map((type) =>
        chip(typeLabels[type], types.includes(type), () =>
          onChange(types.includes(type) ? types.filter((t) => t !== type) : [...types, type]),
        ),
      )}
    </div>
  );
}

interface CalendarProps {
  period: Period;
  today: CivilDate;
  /** Só dias carregados. */
  counts: ReadonlyMap<CivilDate, number>;
  onPick: (date: CivilDate) => void;
}

function Calendar({ period, today, counts, onPick }: CalendarProps) {
  const headingId = useId();
  // Sangra até a borda: em 360 px, sete dias de 48 px não cabem com a margem da página.
  return (
    <Card className="-mx-5 px-1 py-3">
      <h2 id={headingId} className="sr-only">
        Calendário
      </h2>
      <div aria-hidden className="grid grid-cols-7 text-center text-sm text-muted">
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((name, i) => (
          <span key={i}>{name}</span>
        ))}
      </div>
      <ul aria-labelledby={headingId} className="mt-1 grid grid-cols-7">
        {datesOf(period).map((date, i) => {
          const count = counts.get(date);
          return (
            <li key={date} style={i === 0 ? { gridColumnStart: weekday(date) + 1 } : undefined}>
              <button
                type="button"
                disabled={date > today}
                aria-label={`${longDate(date)}${count === undefined ? '' : `, ${plural(count, 'registro', 'registros')}`}`}
                onClick={() => onPick(date)}
                className={cx(
                  'flex min-h-12 w-full flex-col items-center justify-center rounded-xl tabular-nums disabled:text-muted disabled:opacity-60',
                  date === today && 'font-semibold text-accent',
                )}
              >
                {Number(date.slice(8))}
                <span
                  aria-hidden
                  className={cx('mt-0.5 size-1.5 rounded-full', count ? 'bg-accent' : '')}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

interface DayProps extends HistoryScreenProps {
  events: readonly BabyEvent[];
  date: CivilDate;
  entries: DayEntry[];
}

function Day({ date, entries, events, timeZone, sleepTimer, now, authorOf, onOpen }: DayProps) {
  const day = dayInterval(date, timeZone);
  const totals = dayTotals(date, timeZone, events, sleepTimer, now);
  const shown = new Set(entries.map(({ event }) => event.type));
  const feeds = feedCount(totals);
  const summary = [
    totals.asleep > 0 && `dormiu ${formatDuration(totals.asleep)}`,
    feeds > 0 && plural(feeds, 'alimentação', 'alimentações'),
    totals.changes > 0 && plural(totals.changes, 'troca', 'trocas'),
  ].filter(Boolean);
  return (
    <section aria-label={longDate(date)}>
      <h2 className="text-xl font-semibold first-letter:uppercase">{longDate(date)}</h2>
      {summary.length > 0 && (
        <p className="mb-2 text-sm text-muted first-letter:uppercase">{summary.join(' · ')}</p>
      )}
      <DayStrip
        label="Linha do dia. Os horários estão na lista abaixo."
        spans={
          shown.has('sleep')
            ? asleepWithin(day, events, sleepTimer, now).map((part) => ({
                ...toDayMinutes(part, day, timeZone),
                tone: 'sleep' as const,
              }))
            : []
        }
        marks={entries.flatMap(({ event }) =>
          event.type === 'sleep'
            ? []
            : [{ at: minuteOfDay(event.startAt, timeZone), tone: recordLooks[event.type].tone }],
        )}
      />
      <ul className="divide-y divide-line">
        {entries.map(({ event, continued, continues }) => {
          const { Icon, tone } = recordLooks[event.type];
          const { title, time, detail } = describe(event, timeZone);
          return (
            <TimelineItem
              key={event.id}
              icon={<Icon size={22} />}
              tone={tone}
              title={title}
              time={time}
              detail={[
                continued && 'começou no dia anterior',
                continues && 'termina no dia seguinte',
                detail,
                authorOf && `por ${authorOf(event.createdBy)}`,
              ]
                .filter(Boolean)
                .join(' · ')}
              onClick={onOpen ? () => onOpen(event) : undefined}
            />
          );
        })}
      </ul>
    </section>
  );
}
