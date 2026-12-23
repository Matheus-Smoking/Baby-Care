import type { ReactNode } from 'react';
import { ageOn, correctedAgeOn, formatAge } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import { daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { Card } from '@/ui/card';

interface HomeScreenProps {
  child: Child;
  today: CivilDate;
  avatar: ReactNode;
}

export function HomeScreen({ child, today, avatar }: HomeScreenProps) {
  const corrected = correctedAgeOn(child, today);
  // O relógio do aparelho pode estar errado e apontar para antes do nascimento.
  const born = daysBetween(child.birthDate, today) >= 0;
  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center gap-4">
        {avatar}
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-semibold tracking-tight">{child.name}</h1>
          <p className="text-muted">
            {born
              ? formatAge(ageOn(child.birthDate, today))
              : 'Confira a data do aparelho: ela é anterior ao nascimento.'}
          </p>
          {born && corrected.kind === 'corrected' && (
            <p className="text-sm text-muted">Idade corrigida: {formatAge(corrected.age)}</p>
          )}
          {born && corrected.kind === 'before-due-date' && (
            <p className="text-sm text-muted">
              A idade corrigida começa na data prevista do parto.
            </p>
          )}
        </div>
      </header>
      <Card>
        <h2 className="text-lg font-semibold">Perfil pronto</h2>
        <p className="mt-1 max-w-prose text-muted">
          Os registros de sono, mamadas e fraldas chegam na próxima etapa e vão aparecer aqui.
        </p>
      </Card>
    </div>
  );
}
