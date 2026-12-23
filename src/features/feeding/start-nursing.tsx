import type { Side } from '@/domain/events/event';
import { sideLabels } from '@/domain/events/describe';
import { Button } from '@/ui/button';
import { Sheet } from '@/ui/dialog';

interface StartNursingProps {
  suggested: Side | null;
  onStart: (side: Side) => void;
  onManual: () => void;
  onClose: () => void;
}

export function StartNursing({ suggested, onStart, onManual, onClose }: StartNursingProps) {
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Começar a mamada"
      description={
        suggested
          ? `Da última vez, terminou no lado ${sideLabels[suggested === 'left' ? 'right' : 'left'].toLowerCase()}.`
          : 'Escolha o lado. Dá para trocar e pausar depois.'
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          {(['left', 'right'] as const).map((side) => (
            <Button
              key={side}
              variant={suggested === null || suggested === side ? 'primary' : 'secondary'}
              className="min-h-20 flex-1 flex-col gap-0"
              onClick={() => onStart(side)}
            >
              {sideLabels[side]}
              {suggested === side && <span className="text-sm font-normal">Sugestão</span>}
            </Button>
          ))}
        </div>
        <Button variant="ghost" onClick={onManual}>
          Registrar mamada que já aconteceu
        </Button>
      </div>
    </Sheet>
  );
}
