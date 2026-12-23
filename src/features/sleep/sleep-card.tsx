import { Moon, SunMedium } from 'lucide-react';
import type { SleepTimer } from '@/domain/events/event';
import { kindLabels, plural } from '@/domain/events/describe';
import { openWaking } from '@/domain/sleep/sleep';
import { formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Timer } from '@/ui/timer';

interface SleepCardProps {
  timer: SleepTimer;
  timeZone: string;
  editable: boolean;
  onWakeUp: () => void;
  onWaking: () => void;
  onBackToSleep: () => void;
  onAdjust: () => void;
}

export function SleepCard({
  timer,
  timeZone,
  editable,
  onWakeUp,
  onWaking,
  onBackToSleep,
  onAdjust,
}: SleepCardProps) {
  const waking = openWaking(timer)?.[1];
  const closed = Object.values(timer.data.wakings).filter((w) => w.endAt !== null).length;
  return (
    <Card>
      <section aria-label="Sono em andamento" className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-semibold text-sleep">
              {waking ? <SunMedium aria-hidden size={20} /> : <Moon aria-hidden size={20} />}
              {waking ? 'Despertou' : 'Dormindo'}
            </h2>
            <p className="mt-1 text-4xl font-semibold">
              <Timer
                startAt={waking?.startAt ?? timer.startAt}
                label={waking ? 'Tempo acordado neste despertar' : 'Tempo desde que dormiu'}
              />
            </p>
            <p className="mt-1 text-sm text-muted">
              {kindLabels[timer.data.kind]} desde {formatTime(timer.startAt, timeZone)}
              {closed > 0 && ` · ${plural(closed, 'despertar', 'despertares')}`}
            </p>
          </div>
          {editable && (
            <Button variant="ghost" className="-mt-2 -mr-3 px-4" onClick={onAdjust}>
              Ajustar
            </Button>
          )}
        </div>
        {editable && (
          <div className="flex flex-wrap gap-2">
            {waking ? (
              <>
                <Button className="flex-1" onClick={onBackToSleep}>
                  Voltou a dormir
                </Button>
                <Button variant="secondary" className="flex-1" onClick={onWakeUp}>
                  Não dormiu mais
                </Button>
              </>
            ) : (
              <>
                <Button className="flex-1" onClick={onWakeUp}>
                  Acordou
                </Button>
                <Button variant="secondary" className="flex-1" onClick={onWaking}>
                  Só despertou
                </Button>
              </>
            )}
          </div>
        )}
      </section>
    </Card>
  );
}
