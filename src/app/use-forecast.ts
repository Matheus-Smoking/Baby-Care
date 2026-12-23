import { useMemo } from 'react';
import { isType } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import { toBlocks } from '@/domain/sleep/history';
import { baseFor, evaluate, forecast, historyOf, type Evaluation } from '@/domain/sleep/prediction';
import { AUTOMATIC } from '@/domain/sleep/settings';
import { sleepStats, type SleepStats } from '@/domain/sleep/stats';
import type { CivilDate } from '@/domain/time/civil-date';
import type { ForecastState } from '@/features/sleep/next-sleep-card';
import type { Records } from './home-area';
import { useMinute } from './use-now';

export interface SleepView {
  state: ForecastState;
  evaluation: Evaluation | null;
  stats: SleepStats | null;
}

/** Junta registros recentes e histórico. O pesado só é refeito quando algum registro muda. */
export function useForecast(
  { history, events, timers }: Records,
  child: Child,
  today: CivilDate,
  timeZone: string,
): SleepView {
  const now = useMinute();
  const recent = events.status === 'ready' ? events.value.events : null;
  const older = history.status === 'ready' ? history.value.events : null;
  const { birthDate, dueDate, sleepSettings } = child;
  const known = useMemo(() => {
    if (!recent || !older) return null;
    const sleeps = [...older, ...recent].filter(isType('sleep'));
    const settings = sleepSettings ?? AUTOMATIC;
    const base = baseFor({ birthDate, dueDate }, settings, today);
    const past = base && historyOf(toBlocks(sleeps, timeZone), base);
    return {
      base,
      past,
      evaluation: base && past && evaluate(past, base, settings, timeZone),
      stats: sleepStats(sleeps, today, timeZone),
    };
  }, [recent, older, birthDate, dueDate, sleepSettings, today, timeZone]);

  if (!known || timers.status !== 'ready') {
    const failed = [history, events, timers].find((part) => part.status === 'error');
    return {
      state:
        failed?.status === 'error'
          ? { status: 'error', retry: failed.retry }
          : { status: 'loading' },
      evaluation: null,
      stats: null,
    };
  }
  const { base, past, evaluation, stats } = known;
  return {
    evaluation,
    stats,
    state: {
      status: 'ready',
      base,
      forecast:
        past && evaluation
          ? forecast({
              history: past,
              timer: timers.value.sleep,
              base,
              settings: sleepSettings,
              method: evaluation.method,
              timeZone,
              now,
            })
          : { kind: 'no-reference' },
    },
  };
}
