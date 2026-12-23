import { useEffect, useMemo } from 'react';
import { z } from 'zod';
import { isType } from '@/domain/events/event';
import { nextFeed } from '@/domain/events/summary';
import type { Child } from '@/domain/family/child';
import { upcomingDoses } from '@/domain/health/health';
import {
  anyReminder,
  dueReminders,
  NO_REMINDERS,
  reminderPrefsSchema,
  remindersOf,
  type Reminder,
  type ReminderPrefs,
} from '@/domain/reminders/reminders';
import type { CivilDate } from '@/domain/time/civil-date';
import { minuteOfDay } from '@/domain/time/clock';
import { useToast } from '@/ui/toast';
import { parseStored, readStored, useStored, writeStored } from './device-store';
import type { Records } from './home-area';
import { useForecast } from './use-forecast';
import { useMinute } from './use-now';

export const useReminderPrefs = () => useStored('reminders', reminderPrefsSchema, NO_REMINDERS);

const SENT = 'reminders-sent';
const sentSchema = z.array(z.string());
const NONE: string[] = [];
const readSent = () => parseStored(readStored(SENT), sentSchema, NONE);

/** Duas abas abertas: a trava do navegador deixa só uma ficar com cada aviso. */
async function claim(reminders: readonly Reminder[]): Promise<Reminder[]> {
  const take = () => {
    const sent = readSent();
    const mine = reminders.filter(({ key }) => !sent.includes(key));
    if (mine.length > 0) writeStored(SENT, [...sent, ...mine.map(({ key }) => key)].slice(-50));
    return mine;
  };
  return 'locks' in navigator ? navigator.locks.request('baby-care:reminders', take) : take();
}

async function notify({ key, title }: Reminder) {
  const options = { tag: key, icon: `${import.meta.env.BASE_URL}icon-192.png`, lang: 'pt-BR' };
  const worker = await navigator.serviceWorker?.getRegistration();
  // No Android, só o service worker pode mostrar notificação.
  if (worker?.active) await worker.showNotification(title, options);
  else new Notification(title, options);
}

interface WatchProps {
  records: Records;
  child: Child;
  today: CivilDate;
  timeZone: string;
}

/** Avisa enquanto o aplicativo estiver aberto, em qualquer tela. */
export function Reminders(props: WatchProps) {
  const [prefs] = useReminderPrefs();
  return anyReminder(prefs) ? <Watch {...props} prefs={prefs} /> : null;
}

function Watch({ records, child, today, timeZone, prefs }: WatchProps & { prefs: ReminderPrefs }) {
  const toast = useToast();
  const now = useMinute();
  const { state } = useForecast(records, child, today, timeZone);
  const { events, history, timers } = records;
  const recent = events.status === 'ready' ? events.value.events : null;
  const older = history.status === 'ready' ? history.value.events : null;
  const nursing = timers.status !== 'ready' || timers.value.nursing !== null;
  const next =
    state.status === 'ready' && state.forecast.kind === 'estimate' ? state.forecast : null;
  const sleepAt = next?.at ?? null;
  const sleepAfter = next?.wokeAt ?? null;
  const reminders = useMemo(() => {
    if (!recent) return [];
    const feed = nextFeed(recent, now);
    const known = feed.kind === 'estimate' && !nursing ? feed : null;
    const medicines = [...(older ?? []), ...recent].filter(isType('medicine'));
    return remindersOf(prefs, {
      sleepAt,
      sleepAfter,
      feedAt: known?.at ?? null,
      feedAfter: known && known.at - known.interval,
      medicines: upcomingDoses(medicines, now).flatMap(({ id, data: { name, nextAt } }) =>
        nextAt === null ? [] : [{ id, name, nextAt }],
      ),
    }).map((reminder) => ({ ...reminder, key: `${child.id}:${reminder.key}` }));
  }, [recent, older, nursing, prefs, sleepAt, sleepAfter, now, child.id]);

  useEffect(() => {
    const due = dueReminders(
      reminders,
      now,
      minuteOfDay(now, timeZone),
      prefs,
      new Set(readSent()),
    );
    const allowed = 'Notification' in window && Notification.permission === 'granted';
    // Sem permissão e com a tela oculta ninguém veria: fica para quando ela voltar.
    if (due.length === 0 || (!allowed && document.hidden)) return;
    void claim(due).then((mine) => {
      for (const reminder of mine) {
        const show = () => toast({ message: reminder.title });
        if (allowed) notify(reminder).catch(show);
        else show();
      }
    });
  }, [reminders, now, timeZone, prefs, toast]);
  return null;
}
