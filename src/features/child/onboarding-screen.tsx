import { useState } from 'react';
import { Link } from 'react-router';
import type { ChildDetails } from '@/domain/family/child';
import type { CivilDate } from '@/domain/time/civil-date';
import { Checkbox } from '@/ui/checkbox';
import { ChildForm } from './child-form';

interface OnboardingScreenProps {
  today: CivilDate;
  online: boolean;
  busy: boolean;
  onSubmit: (details: ChildDetails) => void;
}

export function OnboardingScreen({ today, online, busy, onSubmit }: OnboardingScreenProps) {
  const [accepted, setAccepted] = useState(false);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Quem vamos acompanhar?</h1>
        <p className="mt-2 text-muted">A idade ajusta as janelas de sono e as referências.</p>
      </header>
      <ChildForm
        today={today}
        submitLabel={busy ? 'Salvando…' : 'Começar'}
        disabled={!accepted || !online || busy}
        onSubmit={onSubmit}
      >
        <div>
          <Checkbox checked={accepted} onChange={setAccepted}>
            Sou responsável pela criança e concordo com o uso dos dados
          </Checkbox>
          <Link
            to="/privacidade"
            className="inline-flex min-h-12 items-center text-accent underline underline-offset-4"
          >
            Ler como os dados são usados
          </Link>
          {!online && (
            <p role="alert" className="text-danger">
              O primeiro cadastro precisa de internet.
            </p>
          )}
        </div>
      </ChildForm>
    </div>
  );
}
