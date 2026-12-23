import { Camera, CircleCheck, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { ageOn, correctedAgeOn, formatAge } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import {
  currentGroup,
  isReference,
  MILESTONE_GROUPS,
  MILESTONES_SOURCE,
  milestoneTitle,
  type Milestone,
} from '@/domain/milestones/milestones';
import { daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { fullDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { SourceLink, Sources } from '@/ui/source-link';

interface MilestonesScreenProps {
  child: Child;
  today: CivilDate;
  milestones: readonly Milestone[];
  onNew: (() => void) | null;
  /** Marca, edita ou só mostra, para quem acompanha. */
  onOpen: (id: string) => void;
}

export function MilestonesScreen(props: MilestonesScreenProps) {
  const { child, today, milestones, onNew, onOpen } = props;
  const achieved = new Map(milestones.map((m) => [m.id, m]));
  const own = milestones
    .filter(({ id }) => !isReference(id))
    .sort((a, b) => b.achievedOn.localeCompare(a.achievedOn));
  const current = currentGroup(child, today);
  const born = daysBetween(child.birthDate, today) >= 0;
  const corrected = born && correctedAgeOn(child, today).kind !== 'not-applicable';
  const row = (id: string, title: string) => (
    <MilestoneRow
      key={id}
      title={title}
      milestone={achieved.get(id)}
      birthDate={child.birthDate}
      onOpen={onNew || achieved.has(id) ? () => onOpen(id) : null}
    />
  );
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Marcos e conquistas</h1>
      <p className="text-muted">
        Cada criança tem o seu ritmo, e as idades são aproximadas. Esta lista é para guardar
        lembranças e conversar com o pediatra. Se algo preocupar você, fale com ele.
        {corrected && ' Como nasceu antes do tempo, a faixa aberta usa a idade corrigida.'}
      </p>
      <Section title="Conquistas da família">
        {own.length > 0 && (
          <Card>
            <ul className="divide-y divide-line">{own.map((m) => row(m.id, milestoneTitle(m)))}</ul>
          </Card>
        )}
        {onNew ? (
          <Button variant="secondary" onClick={onNew}>
            <Plus aria-hidden size={20} />
            Adicionar conquista
          </Button>
        ) : (
          own.length === 0 && <p className="text-muted">Nenhuma conquista registrada.</p>
        )}
      </Section>
      <Section title="Lista por idade">
        {MILESTONE_GROUPS.map((group) => (
          <details
            key={group.from}
            open={group === current || undefined}
            className="rounded-card bg-raised px-5 shadow-card"
          >
            <summary className="flex min-h-14 cursor-pointer items-center font-semibold">
              {group.from === 0 ? 'Até 1 mês' : `De ${group.from} a ${group.to} meses`}
            </summary>
            <ul className="divide-y divide-line pb-3">
              {group.items.map(({ id, title }) => row(id, title))}
            </ul>
          </details>
        ))}
      </Section>
      <p className="text-sm text-muted">
        Adaptado da {MILESTONES_SOURCE.name}, {MILESTONES_SOURCE.pages}, com textos resumidos por
        nós. Licença {MILESTONES_SOURCE.license}.
        <Sources>
          <SourceLink name={MILESTONES_SOURCE.name} url={MILESTONES_SOURCE.url} />
        </Sources>
      </p>
    </div>
  );
}

interface MilestoneRowProps {
  title: string;
  milestone: Milestone | undefined;
  birthDate: CivilDate;
  onOpen: (() => void) | null;
}

function MilestoneRow({ title, milestone, birthDate, onOpen }: MilestoneRowProps) {
  const age =
    milestone && daysBetween(birthDate, milestone.achievedOn) >= 0
      ? formatAge(ageOn(birthDate, milestone.achievedOn))
      : null;
  const content = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words">{title}</span>
        {milestone && (
          <span className="block text-sm text-muted">
            {[fullDate(milestone.achievedOn), age].filter(Boolean).join(' · ')}
          </span>
        )}
      </span>
      {milestone?.photo && <Camera aria-label="Com foto" size={18} className="text-muted" />}
      {milestone ? (
        <CircleCheck aria-label="Registrado" className="shrink-0 text-growth" />
      ) : (
        onOpen && (
          <span className="shrink-0 text-accent underline underline-offset-4">Registrar</span>
        )
      )}
    </>
  );
  const row = 'flex min-h-14 w-full items-center gap-3 py-2 text-left';
  return (
    <li>
      {onOpen ? (
        <button type="button" onClick={onOpen} className={row}>
          {content}
        </button>
      ) : (
        <div className={row}>{content}</div>
      )}
    </li>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
