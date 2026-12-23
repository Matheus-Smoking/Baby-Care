import { Pencil } from 'lucide-react';
import type { BabyEvent, PlainTimer } from '@/domain/events/event';
import { contractionRows } from '@/domain/pregnancy/contractions';
import { civilDateAt } from '@/domain/time/civil-date';
import { formatTime } from '@/domain/time/clock';
import { shortDate } from '@/domain/time/period';
import { Button, IconButton } from '@/ui/button';
import { Card } from '@/ui/card';
import { Timer } from '@/ui/timer';

/** Aqui os segundos importam: uma contração dura perto de um minuto. */
const precise = (ms: number) => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return [minutes > 0 && `${minutes} min`, seconds % 60 > 0 && `${seconds % 60} s`]
    .filter(Boolean)
    .join(' ');
};

interface ContractionsScreenProps {
  events: readonly BabyEvent<'contraction'>[];
  timer: PlainTimer | null;
  timeZone: string;
  /** `null` para quem só acompanha. */
  actions: { onStart: () => void; onFinish: () => void; onManual: () => void } | null;
  onOpen: ((event: BabyEvent) => void) | null;
}

export function ContractionsScreen(props: ContractionsScreenProps) {
  const { events, timer, timeZone, actions, onOpen } = props;
  const rows = contractionRows(events);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Contrações</h1>
      <p className="rounded-2xl bg-sunken px-4 py-3">
        Só marca o tempo, para uma próxima gestação. O aplicativo não diz quando ir à maternidade:
        siga o que a sua equipe de saúde combinou. Numa emergência, ligue 192.
      </p>
      <Card className="flex flex-col gap-4 text-center">
        {timer && (
          <p className="text-4xl font-semibold">
            <Timer startAt={timer.startAt} label="Duração da contração" />
          </p>
        )}
        {actions ? (
          <Button className="min-h-20" onClick={timer ? actions.onFinish : actions.onStart}>
            {timer ? 'Terminou' : 'Começou'}
          </Button>
        ) : (
          !timer && <p className="text-muted">Nenhuma contração em andamento.</p>
        )}
        {actions && !timer && (
          <Button variant="ghost" onClick={actions.onManual}>
            Registrar uma que já passou
          </Button>
        )}
      </Card>
      {rows.length > 0 && (
        <section aria-label="Contrações registradas">
          <table className="w-full text-left tabular-nums">
            <caption className="mb-2 text-left text-sm text-muted">
              O intervalo vai do início de uma ao início da seguinte.
            </caption>
            <thead>
              <tr className="text-sm text-muted">
                <th scope="col" className="font-normal">
                  Início
                </th>
                <th scope="col" className="font-normal">
                  Duração
                </th>
                <th scope="col" className="font-normal">
                  Intervalo
                </th>
                {onOpen && (
                  <th scope="col">
                    <span className="sr-only">Editar</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ event, duration, interval }) => {
                const time = formatTime(event.startAt, timeZone);
                return (
                  <tr key={event.id} className="border-t border-line">
                    <th scope="row" className="py-2 font-semibold">
                      {time}
                      <span className="block text-sm font-normal text-muted">
                        {shortDate(civilDateAt(event.startAt, timeZone))}
                      </span>
                    </th>
                    <td>{precise(duration)}</td>
                    <td>{interval === null ? 'Primeira' : precise(interval)}</td>
                    {onOpen && (
                      <td className="text-right">
                        <IconButton
                          variant="ghost"
                          label={`Editar a das ${time}`}
                          icon={<Pencil aria-hidden size={18} />}
                          onClick={() => onOpen(event)}
                        />
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
