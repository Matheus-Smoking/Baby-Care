import { useState } from 'react';
import { toCalendar } from '@/domain/reminders/reminders';
import { RemindersScreen, type Permission } from '@/features/reminders/reminders-screen';
import { downloadFile } from '@/ui/download';
import type { ChildPageProps } from './child-page';
import { useReminderPrefs } from './reminders';

const currentPermission = (): Permission =>
  'Notification' in window ? Notification.permission : 'unsupported';

export default function RemindersPage({ scope }: ChildPageProps) {
  const [prefs, setPrefs] = useReminderPrefs();
  const [permission, setPermission] = useState(currentPermission);
  return (
    <RemindersScreen
      prefs={prefs}
      permission={permission}
      onChange={setPrefs}
      onAskPermission={() =>
        void Notification.requestPermission().then(() => setPermission(currentPermission()))
      }
      onCalendar={(reminder) =>
        downloadFile(
          'lembrete-baby-care.ics',
          toCalendar(reminder, Date.now(), scope.timeZone, crypto.randomUUID()),
          'text/calendar',
        )
      }
    />
  );
}
