import { Heart, Pause } from 'lucide-react';
import type { NursingTimer, Side } from '@/domain/events/event';
import { sideLabels } from '@/domain/events/describe';
import { activeSide, sideTotals } from '@/domain/feeding/nursing';
import { formatDuration, formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { cx } from '@/ui/tone';
import { Timer } from '@/ui/timer';

const sides: Side[] = ['left', 'right'];

interface NursingCardProps {
  timer: NursingTimer;
  timeZone: string;
  editable: boolean;
  onSide: (side: Side) => void;
  onPause: () => void;
  onFinish: () => void;
}

export function NursingCard({
  timer,
  timeZone,
  editable,
  onSide,
  onPause,
  onFinish,
}: NursingCardProps) {
  const { segments } = timer.data;
  const running = segments.find((s) => s.endAt === null);
  const active = activeSide(segments);
  // Só os trechos encerrados: o que está contando entra pelo cronômetro.
  const closed = sideTotals(segments.filter((s) => s.endAt !== null));
  return (
    <Card>
      <section aria-label="Mamada em andamento" className="flex flex-col gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-semibold text-feeding">
            <Heart aria-hidden size={20} />
            {running ? 'Mamando' : 'Mamada em pausa'}
          </h2>
          <p className="mt-1 text-4xl font-semibold">
            {running ? (
              // Início recuado pelo que já foi contado: o relógio mostra o total sem pausas.
              <Timer startAt={running.startAt - closed.total} label="Tempo total mamando" />
            ) : (
              formatDuration(closed.total)
            )}
          </p>
          <p className="mt-1 text-sm text-muted">Desde {formatTime(timer.startAt, timeZone)}</p>
        </div>
        {editable && (
          <>
            <div className="flex gap-2">
              {sides.map((side) => (
                <button
                  key={side}
                  type="button"
                  aria-pressed={active === side}
                  onClick={() => onSide(side)}
                  className={cx(
                    'flex min-h-20 flex-1 flex-col items-center justify-center rounded-2xl font-semibold',
                    active === side ? 'bg-accent text-on-accent' : 'bg-sunken text-text',
                  )}
                >
                  {sideLabels[side]}
                  <span className="text-sm font-normal tabular-nums">
                    {running && active === side ? (
                      <Timer
                        startAt={running.startAt - closed[side]}
                        label={`Tempo no lado ${sideLabels[side].toLowerCase()}`}
                      />
                    ) : (
                      formatDuration(closed[side])
                    )}
                  </span>
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={onFinish}>
                Terminou
              </Button>
              {running && (
                <Button variant="secondary" className="flex-1" onClick={onPause}>
                  <Pause aria-hidden size={18} />
                  Pausar
                </Button>
              )}
            </div>
          </>
        )}
      </section>
    </Card>
  );
}
