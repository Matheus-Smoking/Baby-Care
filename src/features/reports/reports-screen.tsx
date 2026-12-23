import type { ReactNode } from 'react';
import { formatNumber, plural } from '@/domain/events/describe';
import { feedCount } from '@/domain/events/summary';
import {
  REPORT_DAYS,
  type compareReports,
  type PeriodReport,
  type ReportDays,
} from '@/domain/reports/report';
import { formatDuration, HOUR } from '@/domain/time/clock';
import { fullDate, shortDate } from '@/domain/time/period';
import { BarChart, type Bar } from '@/ui/bar-chart';
import { Card } from '@/ui/card';
import { ChartFrame } from '@/ui/chart-frame';
import { SegmentedControl } from '@/ui/segmented-control';
import type { Tone } from '@/ui/tone';

type Lengths = `${ReportDays}`;
const lengths = REPORT_DAYS.map((days) => ({
  value: `${days}` as Lengths,
  label: `${days} dias`,
}));

const duration = (value: number | null) =>
  value === null ? 'Sem registro' : value === 0 ? '0 min' : formatDuration(value);
const count = (value: number | null) => (value === null ? 'Sem registro' : formatNumber(value, 1));
const volume = (value: number | null) =>
  value === null ? 'Sem registro' : `${formatNumber(value, 0)} ml`;

type Reading = { label: string; read: (report: PeriodReport) => string };
const sleepReadings: Reading[] = [
  { label: 'Sono por dia', read: (r) => duration(r.sleep.asleepPerDay) },
  { label: 'Sonecas por dia', read: (r) => count(r.sleep.napsPerDay) },
  { label: 'Sono por noite', read: (r) => duration(r.sleep.asleepPerNight) },
  { label: 'Despertares por noite', read: (r) => count(r.sleep.wakingsPerNight) },
  { label: 'Maior trecho à noite', read: (r) => duration(r.sleep.longestStretch) },
];
const feedingReadings: Reading[] = [
  { label: 'Vezes por dia', read: (r) => count(r.feedsPerDay) },
  { label: 'Tempo no peito por dia', read: (r) => duration(r.nursingPerDay) },
  { label: 'Mamadeira por dia', read: (r) => volume(r.bottleMlPerDay) },
  { label: 'Refeições por dia', read: (r) => count(r.mealsPerDay) },
];
const pumpingReadings: Reading[] = [
  { label: 'Leite retirado por dia', read: (r) => volume(r.pumping.mlPerDay) },
  { label: 'Vezes por dia', read: (r) => count(r.pumping.timesPerDay) },
];
const tummyReadings: Reading[] = [
  { label: 'Tempo por dia', read: (r) => duration(r.tummy.perDay) },
];
const diaperReadings: Reading[] = [
  { label: 'Trocas por dia', read: (r) => count(r.changesPerDay) },
  { label: 'Com xixi', read: (r) => count(r.peePerDay) },
  { label: 'Com cocô', read: (r) => count(r.poopPerDay) },
];

interface ReportsScreenProps extends ReturnType<typeof compareReports> {
  length: ReportDays;
  onLength: (length: ReportDays) => void;
}

export function ReportsScreen({ current, previous, length, onLength }: ReportsScreenProps) {
  const span = ({ days }: PeriodReport) =>
    `${shortDate(days[0]?.date ?? '')} a ${fullDate(days.at(-1)?.date ?? '')}`;
  const coverage = (recorded: number) => `Registros em ${recorded} de ${length} dias.`;
  /** Topo par, para a metade da escala ser um número inteiro. */
  const topOf = (values: readonly (number | null)[], minimum: number) => {
    const most = Math.max(minimum, ...values.map((v) => v ?? 0));
    return Math.ceil(most / 2) * 2;
  };
  const chart = (
    title: string,
    tone: Tone,
    recorded: number,
    bars: Bar[],
    top: number,
    format: (value: number) => string,
  ) => (
    <ChartFrame
      title={title}
      coverage={coverage(recorded)}
      columns={['Dia', title]}
      rows={bars.map((bar) => ({ key: bar.key, cells: [bar.label, bar.text] }))}
    >
      <BarChart
        label={`${title}, de ${span(current)}. Os valores estão na tabela abaixo.`}
        {...{ tone, bars, top, format }}
      />
    </ChartFrame>
  );
  const counted = (of: (day: PeriodReport['days'][number]) => number, one: string, many: string) =>
    current.days.map((day): Bar => {
      const value = of(day) || null;
      return {
        key: day.date,
        label: shortDate(day.date),
        value,
        text: value === null ? 'Sem registro' : plural(value, one, many),
      };
    });
  const sleepBars = current.sleep.days.map(({ date, asleep }): Bar => ({
    key: date,
    label: shortDate(date),
    value: asleep === null ? null : asleep / HOUR,
    text: duration(asleep),
  }));
  const feedBars = counted(({ totals }) => feedCount(totals), 'vez', 'vezes');
  const diaperBars = counted(({ totals }) => totals.changes, 'troca', 'trocas');
  const whole = (value: number) => formatNumber(value, 1);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Relatórios</h1>
      <SegmentedControl
        label="Período"
        options={lengths}
        value={`${length}`}
        onChange={(value) => onLength(Number(value) as ReportDays)}
      />
      <p className="text-muted">
        De {span(current)}, comparado com {span(previous)}. Hoje não entra, porque ainda não acabou.
        As médias contam só os dias com registro.
      </p>
      <Section title="Sono">
        <Comparison
          readings={sleepReadings}
          {...{ current, previous, length }}
          recorded={[current.coverage.sleep, previous.coverage.sleep]}
        />
        {chart(
          'Horas de sono por dia',
          'sleep',
          current.coverage.sleep,
          sleepBars,
          topOf(
            sleepBars.map(({ value }) => value),
            12,
          ),
          (value) => `${whole(value)} h`,
        )}
      </Section>
      <Section title="Alimentação">
        <Comparison
          readings={feedingReadings}
          {...{ current, previous, length }}
          recorded={[current.coverage.feeding, previous.coverage.feeding]}
        />
        {chart(
          'Alimentações por dia',
          'feeding',
          current.coverage.feeding,
          feedBars,
          topOf(
            feedBars.map(({ value }) => value),
            4,
          ),
          whole,
        )}
      </Section>
      <Section title="Fraldas">
        <Comparison
          readings={diaperReadings}
          {...{ current, previous, length }}
          recorded={[current.coverage.diaper, previous.coverage.diaper]}
        />
        {chart(
          'Trocas por dia',
          'diaper',
          current.coverage.diaper,
          diaperBars,
          topOf(
            diaperBars.map(({ value }) => value),
            4,
          ),
          whole,
        )}
      </Section>
      {current.pumping.days + previous.pumping.days > 0 && (
        <Section title="Ordenha">
          <p className="text-muted">Leite retirado. Não entra na alimentação do bebê.</p>
          <Comparison
            readings={pumpingReadings}
            {...{ current, previous, length }}
            recorded={[current.pumping.days, previous.pumping.days]}
          />
        </Section>
      )}
      {current.tummy.days + previous.tummy.days > 0 && (
        <Section title="Bruços">
          <Comparison
            readings={tummyReadings}
            {...{ current, previous, length }}
            recorded={[current.tummy.days, previous.tummy.days]}
          />
        </Section>
      )}
    </div>
  );
}

interface ComparisonProps {
  readings: readonly Reading[];
  current: PeriodReport;
  previous: PeriodReport;
  length: number;
  recorded: readonly [number, number];
}

function Comparison({ readings, current, previous, length, recorded }: ComparisonProps) {
  return (
    <Card>
      <table className="w-full text-left tabular-nums">
        <caption className="sr-only">Médias do período e do anterior</caption>
        <thead>
          <tr className="text-sm text-muted">
            <th scope="col" className="pb-2 font-normal">
              Média
            </th>
            <th scope="col" className="pb-2 pl-2 font-normal">
              Período
            </th>
            <th scope="col" className="pb-2 pl-2 font-normal">
              Anterior
            </th>
          </tr>
        </thead>
        <tbody>
          {readings.map(({ label, read }) => (
            <tr key={label} className="align-top">
              <th scope="row" className="py-1.5 font-normal">
                {label}
              </th>
              <td className="py-1.5 pl-2 font-semibold">{read(current)}</td>
              <td className="py-1.5 pl-2 text-muted">{read(previous)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-sm text-muted">
        Registros em {recorded[0]} de {length} dias; no período anterior, em {recorded[1]} de{' '}
        {length}.
      </p>
    </Card>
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
