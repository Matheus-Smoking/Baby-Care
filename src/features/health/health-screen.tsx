import { HeartPulse } from 'lucide-react';
import type { ReactNode } from 'react';
import { describe } from '@/domain/events/describe';
import type { BabyEvent } from '@/domain/events/event';
import { needsAttention, upcomingDoses } from '@/domain/health/health';
import { civilDateAt, type CivilDate } from '@/domain/time/civil-date';
import { DAY, formatTime } from '@/domain/time/clock';
import { shortDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { recordLooks } from '@/ui/record-looks';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';
import { AttentionNotice } from './attention-notice';
import { CloseDosesAlert } from './close-doses-alert';

const SHOWN = 20;

interface HealthScreenProps {
  birthDate: CivilDate;
  now: number;
  timeZone: string;
  temperatures: readonly BabyEvent<'temperature'>[];
  medicines: readonly BabyEvent<'medicine'>[];
  authorOf: (uid: string) => string;
  onTemperature: (() => void) | null;
  onMedicine: (() => void) | null;
  onOpen: ((event: BabyEvent) => void) | null;
}

export function HealthScreen(props: HealthScreenProps) {
  const { birthDate, now, timeZone, temperatures, medicines, authorOf, onOpen } = props;
  const upcoming = upcomingDoses(medicines, now);
  const latest = temperatures.reduce<BabyEvent<'temperature'> | null>(
    (a, b) => (!a || b.startAt > a.startAt ? b : a),
    null,
  );
  const moment = (at: number) =>
    `${shortDate(civilDateAt(at, timeZone))} às ${formatTime(at, timeZone)}`;
  const list = (title: string, events: readonly BabyEvent[]) =>
    events.length > 0 && (
      <Section title={title}>
        <ul className="divide-y divide-line">
          {[...events]
            .sort((a, b) => b.startAt - a.startAt)
            .slice(0, SHOWN)
            .map((event) => {
              const { Icon, tone } = recordLooks[event.type];
              const { title: name, detail } = describe(event, timeZone);
              return (
                <TimelineItem
                  key={event.id}
                  icon={<Icon size={22} />}
                  tone={tone}
                  title={name}
                  time={moment(event.startAt)}
                  detail={[detail, `por ${authorOf(event.createdBy)}`].filter(Boolean).join(' · ')}
                  onClick={onOpen ? () => onOpen(event) : undefined}
                />
              );
            })}
        </ul>
        {events.length > SHOWN && (
          <p className="text-sm text-muted">Os mais antigos estão no Histórico.</p>
        )}
      </Section>
    );
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Saúde</h1>
      <CloseDosesAlert
        medicines={medicines}
        since={now - DAY}
        authorOf={authorOf}
        timeZone={timeZone}
      />
      {latest &&
        now - latest.startAt < DAY &&
        needsAttention(latest.data.tenths, birthDate, civilDateAt(latest.startAt, timeZone)) && (
          <AttentionNotice />
        )}
      {props.onTemperature && props.onMedicine && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" className="px-2" onClick={props.onTemperature}>
            Temperatura
          </Button>
          <Button variant="secondary" className="px-2" onClick={props.onMedicine}>
            Remédio
          </Button>
        </div>
      )}
      {upcoming.length > 0 && (
        <Section title="Próximos horários informados">
          <Card>
            <ul className="flex flex-col gap-2">
              {upcoming.map(({ id, data }) => (
                <li key={id} className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{data.name}</span>
                  <span className="shrink-0 tabular-nums">
                    {data.nextAt !== null && moment(data.nextAt)}
                    {data.nextAt !== null && data.nextAt < now && (
                      <span className="block text-right text-sm text-muted">já passou</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">
              São os horários que a família anotou. O aplicativo ainda não envia lembretes.
            </p>
          </Card>
        </Section>
      )}
      {temperatures.length + medicines.length === 0 && (
        <EmptyState icon={<HeartPulse size={32} />} title="Nenhum registro de saúde">
          Temperaturas e remédios anotados pela família aparecem aqui.
        </EmptyState>
      )}
      {list('Remédios', medicines)}
      {list('Temperaturas', temperatures)}
      <p className="text-sm text-muted">
        O Baby Care guarda o que você anota. Ele não faz diagnóstico, não calcula dose e não
        substitui o pediatra.
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
