import type { BabyEvent } from '@/domain/events/event';
import { closeDoses } from '@/domain/health/health';
import { formatTime } from '@/domain/time/clock';

interface CloseDosesAlertProps {
  medicines: readonly BabyEvent<'medicine'>[];
  since: number;
  authorOf: (uid: string) => string;
  timeZone: string;
}

/** Duas pessoas podem registrar ao mesmo tempo: o aviso aparece para todas depois. */
export function CloseDosesAlert({ medicines, since, authorOf, timeZone }: CloseDosesAlertProps) {
  return closeDoses(medicines, since).map(({ name, first, second }) => (
    <div
      key={second.id}
      role="alert"
      className="rounded-card border-2 border-danger bg-raised px-5 py-4"
    >
      <p className="font-semibold">Possível dose repetida: {name}</p>
      <p className="text-muted">
        Registrado às {formatTime(first.startAt, timeZone)}, por {authorOf(first.createdBy)}, e às{' '}
        {formatTime(second.startAt, timeZone)}, por {authorOf(second.createdBy)}. Conversem para
        conferir. Se foram dadas duas doses, fale com o pediatra ou o farmacêutico.
      </p>
    </div>
  ));
}
