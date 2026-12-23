import { typeLabels } from '@/domain/events/describe';
import type { PlainTimer, PlainTimerKind } from '@/domain/events/event';
import { formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Sheet } from '@/ui/dialog';
import { recordLooks } from '@/ui/record-looks';
import { Timer } from '@/ui/timer';
import { toneText } from '@/ui/tone';

interface PlainTimerCardProps {
  kind: PlainTimerKind;
  timer: PlainTimer;
  timeZone: string;
  editable: boolean;
  onFinish: () => void;
}

export function PlainTimerCard({ kind, timer, timeZone, editable, onFinish }: PlainTimerCardProps) {
  const { Icon, tone } = recordLooks[kind];
  const label = typeLabels[kind];
  return (
    <Card>
      <section aria-label={`${label} em andamento`} className="flex flex-col gap-4">
        <div>
          <h2 className={`flex items-center gap-2 font-semibold ${toneText[tone]}`}>
            <Icon aria-hidden size={20} />
            {label}
          </h2>
          <p className="mt-1 text-4xl font-semibold">
            <Timer startAt={timer.startAt} label={`Tempo de ${label.toLowerCase()}`} />
          </p>
          <p className="mt-1 text-sm text-muted">Desde {formatTime(timer.startAt, timeZone)}</p>
        </div>
        {editable && <Button onClick={onFinish}>Terminou</Button>}
      </section>
    </Card>
  );
}

interface StartPlainTimerProps {
  kind: PlainTimerKind;
  onStart: () => void;
  onManual: () => void;
  onClose: () => void;
}

export function StartPlainTimer({ kind, onStart, onManual, onClose }: StartPlainTimerProps) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={typeLabels[kind]}>
      <div className="flex flex-col gap-2">
        <Button onClick={onStart}>Iniciar cronômetro</Button>
        <Button variant="secondary" onClick={onManual}>
          Registrar o que já aconteceu
        </Button>
      </div>
    </Sheet>
  );
}
