import { Plus, Ruler } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { formatMeasures, formatNumber } from '@/domain/events/describe';
import type { BabyEvent } from '@/domain/events/event';
import { correctedAgeOn } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import {
  formatPercentile,
  GROWTH_SOURCE,
  growthSeries,
  TABLE_MONTHS,
  type GrowthTable,
  type Measure,
} from '@/domain/growth/growth';
import { civilDateAt, daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { fullDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ChartFrame } from '@/ui/chart-frame';
import { recordLooks } from '@/ui/record-looks';
import { SegmentedControl } from '@/ui/segmented-control';
import { SourceLink, Sources } from '@/ui/source-link';
import { EmptyState } from '@/ui/states';
import { TimelineItem } from '@/ui/timeline-item';
import { GrowthChart } from './growth-chart';

const measures = [
  { value: 'weight', label: 'Peso', unit: 'kg' },
  { value: 'length', label: 'Altura', unit: 'cm' },
  { value: 'head', label: 'Cabeça', unit: 'cm' },
] as const satisfies readonly { value: Measure; label: string; unit: string }[];

interface GrowthScreenProps {
  child: Child;
  today: CivilDate;
  timeZone: string;
  events: readonly BabyEvent<'measurement'>[];
  /** `null` sem sexo informado no perfil: só as medidas. */
  table: GrowthTable | null;
  onNew: (() => void) | null;
  onOpen: ((event: BabyEvent) => void) | null;
}

export function GrowthScreen(props: GrowthScreenProps) {
  const { child, today, timeZone, events, table, onNew, onOpen } = props;
  const [measure, setMeasure] = useState<Measure>('weight');
  const { label, unit } = measures.find(({ value }) => value === measure) ?? measures[0];
  const series = growthSeries(measure, events, child, table, timeZone);
  const drawn = series.flatMap((p) => (p.months === null ? [] : [{ ...p, months: p.months }]));
  const last = series.at(-1);
  const corrected =
    daysBetween(child.birthDate, today) >= 0 &&
    correctedAgeOn(child, today).kind !== 'not-applicable';
  const { Icon, tone } = recordLooks.measurement;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Crescimento</h1>
      {onNew && (
        <Button onClick={onNew}>
          <Plus aria-hidden size={20} />
          Registrar medidas
        </Button>
      )}
      {events.length === 0 ? (
        <EmptyState icon={<Ruler size={32} />} title="Nenhuma medida ainda">
          Anote o peso, o comprimento ou o perímetro da cabeça que o pediatra mediu.
        </EmptyState>
      ) : (
        <>
          <SegmentedControl
            label="Medida"
            options={measures}
            value={measure}
            onChange={setMeasure}
          />
          {last ? (
            <>
              <Card>
                <p className="text-sm text-muted">Última medida, em {fullDate(last.date)}</p>
                <p className="text-3xl font-semibold tabular-nums">
                  {formatNumber(last.value, 3)} {unit}
                </p>
                {last.percentile !== null && (
                  <p className="mt-2">
                    Percentil <strong>{formatPercentile(last.percentile)}</strong>.{' '}
                    <span className="text-muted">
                      É a posição entre 100 crianças da mesma idade e do mesmo sexo na referência. O
                      percentil 50 é o meio, e não uma meta.
                    </span>
                  </p>
                )}
              </Card>
              <ChartFrame
                title={`${label} por idade`}
                coverage={
                  table
                    ? 'As linhas finas são os percentis 3, 15, 50, 85 e 97 da referência.'
                    : 'Só as medidas registradas.'
                }
                columns={['Data', `${label} (${unit})`, ...(table ? ['Percentil'] : [])]}
                rows={[...series].reverse().map((p) => ({
                  key: p.id,
                  cells: [
                    fullDate(p.date),
                    formatNumber(p.value, 3),
                    ...(table
                      ? [p.percentile === null ? 'Fora da tabela' : formatPercentile(p.percentile)]
                      : []),
                  ],
                }))}
              >
                {drawn.length > 0 ? (
                  <GrowthChart
                    label={`${label} por idade, com ${drawn.length} ${drawn.length === 1 ? 'medida' : 'medidas'}. Os valores estão na tabela abaixo.`}
                    points={drawn}
                    rows={table?.[measure] ?? null}
                    unit={unit}
                  />
                ) : (
                  <p className="text-muted">
                    O gráfico começa na data prevista do parto. Até lá, veja os valores na tabela.
                  </p>
                )}
              </ChartFrame>
            </>
          ) : (
            <p className="text-muted">Esta medida ainda não foi registrada.</p>
          )}
          <Notes hasTable={table !== null} corrected={corrected} />
          <section aria-label="Todas as medidas">
            <h2 className="text-xl font-semibold">Todas as medidas</h2>
            <ul className="divide-y divide-line">
              {[...events]
                .sort((a, b) => b.startAt - a.startAt)
                .map((event) => (
                  <TimelineItem
                    key={event.id}
                    icon={<Icon size={22} />}
                    tone={tone}
                    title={formatMeasures(event.data)}
                    time={fullDate(civilDateAt(event.startAt, timeZone))}
                    {...(event.note ? { detail: event.note } : {})}
                    onClick={onOpen ? () => onOpen(event) : undefined}
                  />
                ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Notes({ hasTable, corrected }: { hasTable: boolean; corrected: boolean }) {
  return (
    <div className="flex flex-col gap-2 text-sm text-muted">
      {hasTable ? (
        <>
          <p>
            Curvas do nascimento aos {TABLE_MONTHS} meses. Entre dois meses, o valor é interpolado.
            A OMS e o CDC não endossam este aplicativo.
            <Sources>
              <SourceLink {...GROWTH_SOURCE} />
            </Sources>
          </p>
          {corrected && <p>Nasceu antes do tempo: a curva usa a idade corrigida até os 2 anos.</p>}
          <p>
            Um número sozinho não diz se está tudo bem. Quem avalia o crescimento é o pediatra, pela
            sequência de medidas.
          </p>
        </>
      ) : (
        <p>
          Para comparar com a referência da OMS, informe o sexo no{' '}
          <Link
            to="/bebe"
            className="inline-flex min-h-12 min-w-12 items-center text-accent underline underline-offset-4"
          >
            perfil
          </Link>
          . Ele serve só para escolher a curva.
        </p>
      )}
    </div>
  );
}
