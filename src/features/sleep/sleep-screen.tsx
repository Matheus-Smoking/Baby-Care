import { Moon, MoonStar, Settings2, SunMedium } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { plural } from '@/domain/events/describe';
import { explain, sleepLabels } from '@/domain/sleep/explain';
import type { Comparison, Evaluation, Scenario } from '@/domain/sleep/prediction';
import type { SleepSettings } from '@/domain/sleep/settings';
import type { SleepStats } from '@/domain/sleep/stats';
import { formatDuration, formatTime, MINUTE, toLocal } from '@/domain/time/clock';
import { Card, StatTile } from '@/ui/card';
import { NextSleepCard, RangeSource, type ForecastState } from './next-sleep-card';

interface SleepScreenProps {
  state: ForecastState;
  settings: SleepSettings | null;
  /** `null` enquanto o histórico não carregou. */
  evaluation: Evaluation | null;
  stats: SleepStats | null;
  timeZone: string;
}

export function SleepScreen({ state, settings, evaluation, stats, timeZone }: SleepScreenProps) {
  const ready = state.status === 'ready' ? state : null;
  const estimate = ready?.forecast.kind === 'estimate' ? ready.forecast : null;
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Sono</h1>
      <NextSleepCard state={state} timeZone={timeZone} />
      {estimate && ready?.base && evaluation && (
        <Section title="Por que este horário?">
          <Card>
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {explain(estimate, ready.base, settings, evaluation, timeZone).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-muted">
              Cálculo próprio, sem valor médico. <RangeSource base={ready.base} />
            </p>
          </Card>
        </Section>
      )}
      {estimate && !estimate.late && (
        <Section title="Resto do dia">
          <Plan title="Mais provável" plan={estimate.plan} timeZone={timeZone} />
          {estimate.alternatives.map((plan) => (
            <Plan key={plan.naps} title="Outra possibilidade" plan={plan} timeZone={timeZone} />
          ))}
        </Section>
      )}
      <Link
        to="/ajustes/sono"
        className="flex min-h-14 items-center gap-3 rounded-card bg-raised px-5 font-semibold shadow-card"
      >
        <Settings2 aria-hidden size={22} className="text-accent" />
        Ajustes de sono
      </Link>
      {stats && <Stats stats={stats} />}
      {evaluation && <Accuracy evaluation={evaluation} timeZone={timeZone} />}
    </div>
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

function Plan({ title, plan, timeZone }: { title: string; plan: Scenario; timeZone: string }) {
  return (
    <Card>
      <h3 className="font-semibold">
        {title}: {plural(plan.naps, 'soneca', 'sonecas')} no dia
      </h3>
      <ul className="mt-2 flex flex-col gap-1">
        {plan.sleeps.map(({ kind, startAt, endAt }) => (
          <li key={startAt} className="flex justify-between gap-3">
            <span>{sleepLabels[kind]}</span>
            <span className="text-muted tabular-nums">
              por volta de {formatTime(startAt, timeZone)}
              {kind === 'nap' && ` até ${formatTime(endAt, timeZone)}`}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const orMissing = (value: number | null) =>
  value === null ? 'Sem registro' : formatDuration(value);
const decimal = (value: number | null) =>
  value === null ? 'Sem registro' : value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
const shortDate = (date: string) => date.slice(5).split('-').reverse().join('/');

function Stats({ stats }: { stats: SleepStats }) {
  return (
    <Section title="Últimos 7 dias">
      <p className="text-muted">
        {stats.recordedDays === 0
          ? 'Nenhum sono registrado nos 7 dias antes de hoje.'
          : `Médias de ${plural(stats.recordedDays, 'dia', 'dias')} com registro. Hoje não entra, porque ainda não acabou.`}
      </p>
      {stats.recordedDays > 0 && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              icon={<Moon size={18} />}
              tone="sleep"
              label="Sono por dia"
              value={orMissing(stats.asleepPerDay)}
              detail={`${formatDuration(stats.total)} no total`}
            />
            <StatTile
              icon={<SunMedium size={18} />}
              tone="sleep"
              label="Sonecas por dia"
              value={decimal(stats.napsPerDay)}
            />
            <StatTile
              icon={<MoonStar size={18} />}
              tone="sleep"
              label="Sono por noite"
              value={orMissing(stats.asleepPerNight)}
              detail={plural(stats.nights, 'noite', 'noites')}
            />
            <StatTile
              icon={<MoonStar size={18} />}
              tone="sleep"
              label="Despertares"
              value={decimal(stats.wakingsPerNight)}
              detail={`por noite · maior trecho ${orMissing(stats.longestStretch)}`}
            />
          </div>
          <Card>
            <h3 className="font-semibold">Dia a dia</h3>
            <ul className="mt-2 flex flex-col gap-2">
              {stats.days.map(({ date, asleep, naps }) => (
                <li key={date} className="grid grid-cols-[3.5rem_1fr] items-center gap-x-3">
                  <span className="tabular-nums">{shortDate(date)}</span>
                  <span className="text-muted">
                    {asleep === null
                      ? 'Sem registro'
                      : `${formatDuration(asleep)} · ${plural(naps, 'soneca', 'sonecas')}`}
                  </span>
                  <span aria-hidden className="col-start-2 h-1.5 rounded-full bg-sunken">
                    <span
                      className="block h-full rounded-full bg-sleep"
                      style={{
                        width: `${Math.min(100, ((asleep ?? 0) / (24 * 60 * MINUTE)) * 100)}%`,
                      }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </Section>
  );
}

const SHOWN = 8;

function Accuracy({ evaluation, timeZone }: { evaluation: Evaluation; timeZone: string }) {
  const { comparisons, error, ageError, coverage, method } = evaluation;
  return (
    <Section title="Previsto e real">
      {error === null || ageError === null || coverage === null ? (
        <p className="text-muted">
          {method === 'manual'
            ? 'Com valores definidos por você, não há previsão para comparar.'
            : 'A comparação aparece depois das 8 semanas, com alguns dias de registros seguidos.'}
        </p>
      ) : (
        <Card>
          <p>
            Em {plural(comparisons.length, 'sono', 'sonos')} dos últimos dias, a diferença média foi
            de <strong>{formatDuration(error)}</strong>. Só com a referência da idade, seria de{' '}
            {formatDuration(ageError)}.
          </p>
          <p className="mt-1 text-muted">
            {Math.round(coverage * 100)}% começaram dentro da faixa.{' '}
            {method === 'age'
              ? 'Como o histórico não ajudou, o aplicativo está usando a referência da idade.'
              : 'Cada estimativa usa só o que já estava registrado naquele momento.'}
          </p>
          <ul className="mt-4 flex flex-col gap-3">
            {comparisons
              .slice(-SHOWN)
              .reverse()
              .map((item) => (
                <ComparisonRow key={item.wokeAt} item={item} timeZone={timeZone} />
              ))}
          </ul>
          <p className="mt-4 text-sm text-muted">
            A barra é a faixa estimada e o ponto é quando dormiu. Dormir fora da faixa não é erro de
            ninguém.
          </p>
        </Card>
      )}
    </Section>
  );
}

function ComparisonRow({ item, timeZone }: { item: Comparison; timeZone: string }) {
  const { low, high, actual } = item;
  const from = Math.min(low, actual) - 15 * MINUTE;
  const to = Math.max(high, actual) + 15 * MINUTE;
  const place = (at: number) => `${((at - from) / (to - from)) * 100}%`;
  return (
    <li>
      <p className="flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="tabular-nums">
          {shortDate(toLocal(actual, timeZone).slice(0, 10))} · dormiu{' '}
          {formatTime(actual, timeZone)}
        </span>
        <span className="text-muted tabular-nums">
          faixa {formatTime(low, timeZone)} a {formatTime(high, timeZone)}
        </span>
      </p>
      <span aria-hidden className="relative mt-1 block h-3 rounded-full bg-sunken">
        <span
          className="absolute inset-y-0 rounded-full border-2 border-dotted border-sleep"
          style={{ left: place(low), right: `calc(100% - ${place(high)})` }}
        />
        <span
          className="absolute top-0 size-3 -translate-x-1/2 rounded-full bg-sleep"
          style={{ left: place(actual) }}
        />
      </span>
    </li>
  );
}
