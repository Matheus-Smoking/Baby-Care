import { Printer } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { describe } from '@/domain/events/describe';
import { isType, type BabyEvent } from '@/domain/events/event';
import { ageOn, correctedAgeOn, formatAge } from '@/domain/family/age';
import type { Child } from '@/domain/family/child';
import type { PeriodReport, ReportDays } from '@/domain/reports/report';
import { civilDateAt, daysBetween, type CivilDate } from '@/domain/time/civil-date';
import { startOfDay } from '@/domain/time/clock';
import { fullDate, shortDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Checkbox } from '@/ui/checkbox';
import { SegmentedControl } from '@/ui/segmented-control';
import { diaperReadings, feedingReadings, sleepReadings, type Reading } from './readings';
import { lengths } from './reports-screen';

const parts = [
  { id: 'sleep', label: 'Sono' },
  { id: 'feeding', label: 'Alimentação' },
  { id: 'diaper', label: 'Fraldas' },
  { id: 'measures', label: 'Medidas' },
  { id: 'temperatures', label: 'Temperaturas' },
  { id: 'medicines', label: 'Remédios' },
  { id: 'symptoms', label: 'Refeições com sintomas' },
] as const;
type Part = (typeof parts)[number]['id'];
/** Medidas são raras: mostra as últimas, de qualquer data. */
const LAST_MEASURES = 6;

interface VisitScreenProps {
  child: Child;
  today: CivilDate;
  timeZone: string;
  report: PeriodReport;
  events: readonly BabyEvent[];
  measures: readonly BabyEvent<'measurement'>[];
  length: ReportDays;
  onLength: (length: ReportDays) => void;
  onPrint: () => void;
}

export function VisitScreen(props: VisitScreenProps) {
  const { child, today, timeZone, report, events, measures, length, onLength, onPrint } = props;
  const [chosen, setChosen] = useState<readonly Part[]>(parts.map(({ id }) => id));
  const first = report.days[0]?.date ?? today;
  const last = report.days.at(-1)?.date ?? today;
  const born = daysBetween(child.birthDate, today) >= 0;
  const corrected = correctedAgeOn(child, today);
  const since = startOfDay(first, timeZone);
  const recent = events
    .filter(({ startAt }) => startAt >= since)
    .sort((a, b) => b.startAt - a.startAt);
  const shows = (part: Part) => chosen.includes(part);
  const averages = (part: Part, title: string, readings: readonly Reading[], days: number) =>
    shows(part) && (
      <Section title={`${title}: médias por dia`}>
        <p className="text-sm text-muted">
          Registros em {days} de {length} dias. Só eles entram na média.
        </p>
        <table className="w-full text-left tabular-nums">
          <tbody>
            {readings.map(({ label, read }) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="py-1.5 font-normal">
                  {label}
                </th>
                <td className="py-1.5 pl-2 text-right font-semibold">{read(report)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    );
  const list = (part: Part, title: string, items: readonly BabyEvent[]) =>
    shows(part) && (
      <Section title={title}>
        {items.length === 0 ? (
          <p className="text-muted">Nenhum registro.</p>
        ) : (
          <ul>
            {items.map((event) => {
              const { title: name, time, detail } = describe(event, timeZone);
              return (
                <li
                  key={event.id}
                  className="flex justify-between gap-4 border-t border-line py-1.5 break-inside-avoid"
                >
                  <span className="min-w-0 break-words">
                    {[name, detail].filter(Boolean).join(' · ')}
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {shortDate(civilDateAt(event.startAt, timeZone))}, {time}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    );
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 print:max-w-none">
      <div className="flex flex-col gap-6 print:hidden">
        <h1 className="text-3xl font-semibold tracking-tight">Relatório para consulta</h1>
        <p className="text-muted">
          Escolha o que levar. A página é montada neste aparelho e só sai dele se você imprimir ou
          enviar o PDF.
        </p>
        <SegmentedControl
          label="Período"
          options={lengths}
          value={`${length}`}
          onChange={(value) => onLength(Number(value) as ReportDays)}
        />
        <Card>
          <fieldset>
            <legend className="font-semibold">Incluir</legend>
            {parts.map(({ id, label }) => (
              <Checkbox
                key={id}
                checked={shows(id)}
                onChange={(on) =>
                  setChosen(on ? [...chosen, id] : chosen.filter((other) => other !== id))
                }
              >
                {label}
              </Checkbox>
            ))}
          </fieldset>
        </Card>
        <Button disabled={chosen.length === 0} onClick={onPrint}>
          <Printer aria-hidden size={20} />
          Imprimir ou salvar em PDF
        </Button>
        <h2 className="text-xl font-semibold">Prévia</h2>
      </div>
      <article
        aria-label="Relatório"
        className="flex flex-col gap-5 rounded-card bg-raised p-5 shadow-card print:bg-transparent print:p-0 print:shadow-none"
      >
        <header>
          <p className="text-2xl font-semibold">{child.name}</p>
          <p>
            Nascimento em {fullDate(child.birthDate)}
            {born && `, ${formatAge(ageOn(child.birthDate, today))}`}
            {born &&
              corrected.kind === 'corrected' &&
              ` (idade corrigida: ${formatAge(corrected.age)})`}
          </p>
          <p>
            Médias de {shortDate(first)} a {fullDate(last)}. Listas até hoje, {fullDate(today)}.
          </p>
        </header>
        {averages('sleep', 'Sono', sleepReadings, report.coverage.sleep)}
        {averages('feeding', 'Alimentação', feedingReadings, report.coverage.feeding)}
        {averages('diaper', 'Fraldas', diaperReadings, report.coverage.diaper)}
        {list(
          'measures',
          'Últimas medidas',
          [...measures].sort((a, b) => b.startAt - a.startAt).slice(0, LAST_MEASURES),
        )}
        {list('temperatures', 'Temperaturas', recent.filter(isType('temperature')))}
        {list('medicines', 'Remédios', recent.filter(isType('medicine')))}
        {list(
          'symptoms',
          'Refeições com sintomas',
          recent.filter(isType('solids')).filter(({ data }) => data.symptoms.length > 0),
        )}
        <p className="text-sm text-muted">
          Registros feitos pela família no Baby Care. Pode faltar algo que não foi anotado.
        </p>
      </article>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="break-inside-auto">
      <h3 className="mb-1 text-lg font-semibold break-after-avoid">{title}</h3>
      {children}
    </section>
  );
}
