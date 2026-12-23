import { Plus, Utensils } from 'lucide-react';
import type { ReactNode } from 'react';
import { acceptanceLabels, describe, plural } from '@/domain/events/describe';
import type { BabyEvent } from '@/domain/events/event';
import { allergenReport, foodHistory, SOLIDS_SOURCES } from '@/domain/feeding/foods';
import { civilDateAt } from '@/domain/time/civil-date';
import { fullDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { recordLooks } from '@/ui/record-looks';
import { SourceLink, Sources } from '@/ui/source-link';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';

const SHOWN = 20;
const withSymptoms = (count: number) =>
  plural(count, 'refeição com sintoma', 'refeições com sintoma');

interface FoodsScreenProps {
  meals: readonly BabyEvent<'solids'>[];
  timeZone: string;
  onNew: (() => void) | null;
  onOpen: ((event: BabyEvent) => void) | null;
}

export function FoodsScreen({ meals, timeZone, onNew, onOpen }: FoodsScreenProps) {
  const foods = foodHistory(meals);
  const date = (at: number) => fullDate(civilDateAt(at, timeZone));
  const { Icon, tone } = recordLooks.solids;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Alimentos</h1>
      {onNew && (
        <Button onClick={onNew}>
          <Plus aria-hidden size={20} />
          Registrar refeição
        </Button>
      )}
      {meals.length === 0 ? (
        <EmptyState icon={<Utensils size={32} />} title="Nenhuma refeição ainda">
          Cada alimento oferecido aparece aqui, com quantas vezes foi provado.
        </EmptyState>
      ) : (
        <>
          <Section title={plural(foods.length, 'alimento provado', 'alimentos provados')}>
            <Card>
              <ul className="divide-y divide-line">
                {foods.map((food) => (
                  <li key={food.key} className="py-3 first:pt-0 last:pb-0">
                    <p className="flex justify-between gap-3">
                      <strong className="min-w-0 break-words">{food.name}</strong>
                      <span className="shrink-0">{plural(food.times, 'vez', 'vezes')}</span>
                    </p>
                    <p className="text-sm text-muted">
                      {[
                        `Primeira em ${date(food.firstAt)}`,
                        food.acceptance && acceptanceLabels[food.acceptance],
                        food.withSymptoms > 0 && withSymptoms(food.withSymptoms),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          </Section>
          <Section title="Alimentos que mais causam alergia">
            <Card>
              <ul className="divide-y divide-line">
                {allergenReport(meals).map((group) => (
                  <li key={group.name} className="py-3 first:pt-0">
                    <p className="flex justify-between gap-3">
                      <strong>{group.name}</strong>
                      <span className="text-right">
                        {group.times > 0 ? plural(group.times, 'vez', 'vezes') : 'Sem registro'}
                      </span>
                    </p>
                    {group.times > 0 && (
                      <p className="text-sm break-words text-muted">
                        {[
                          group.foods.map(({ name }) => name).join(', '),
                          group.withSymptoms > 0 && withSymptoms(group.withSymptoms),
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-sm text-muted">
                O grupo é reconhecido pelo nome que você escreveu. Um prato pode conter outros
                ingredientes. O sintoma vale para a refeição inteira e não confirma alergia: leve
                esta lista ao pediatra.
                <Sources>
                  <SourceLink {...SOLIDS_SOURCES.allergens} />
                  <SourceLink {...SOLIDS_SOURCES.severe} />
                </Sources>
              </p>
            </Card>
          </Section>
          <Section title="Refeições">
            <ul className="divide-y divide-line">
              {[...meals]
                .sort((a, b) => b.startAt - a.startAt)
                .slice(0, SHOWN)
                .map((meal) => (
                  <TimelineItem
                    key={meal.id}
                    icon={<Icon size={22} />}
                    tone={tone}
                    title={date(meal.startAt)}
                    time={describe(meal, timeZone).time}
                    detail={[describe(meal, timeZone).detail, meal.data.photo && 'com foto']
                      .filter(Boolean)
                      .join(' · ')}
                    onClick={onOpen ? () => onOpen(meal) : undefined}
                  />
                ))}
            </ul>
            {meals.length > SHOWN && (
              <p className="text-sm text-muted">As mais antigas estão no Histórico.</p>
            )}
          </Section>
        </>
      )}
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
