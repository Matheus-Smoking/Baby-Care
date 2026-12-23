import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { confidenceLabels } from '@/domain/sleep/explain';
import type { Base, Forecast } from '@/domain/sleep/prediction';
import { formatDuration, formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';

export type ForecastState =
  | { status: 'loading' }
  | { status: 'error'; retry: () => void }
  | { status: 'ready'; forecast: Forecast; base: Base | null };

/** Fonte da faixa por idade, sempre junto de quem a usa. */
export function RangeSource({ base }: { base: Base }) {
  if (!base.source) return null;
  return (
    <>
      Fonte da faixa por idade:{' '}
      <a
        href={base.source.url}
        target="_blank"
        rel="noreferrer"
        className="inline-flex min-h-12 min-w-12 items-center underline underline-offset-4"
      >
        {base.source.name}
      </a>
    </>
  );
}

interface NextSleepCardProps {
  state: ForecastState;
  timeZone: string;
  /** Fora da tela de sono, leva até ela. */
  linked?: boolean;
}

export function NextSleepCard({ state, timeZone, linked = false }: NextSleepCardProps) {
  return (
    <section aria-label="Próximo sono">
      <Card className="flex flex-col gap-1">
        <Content state={state} timeZone={timeZone} />
        {linked && (
          <Link
            to="/sono"
            className="mt-1 -mb-2 flex min-h-12 items-center gap-1 self-start font-semibold text-accent"
          >
            Sono em detalhes
            <ChevronRight aria-hidden size={18} />
          </Link>
        )}
      </Card>
    </section>
  );
}

function Text({ title, value, children }: { title: string; value?: string; children: ReactNode }) {
  return (
    <>
      <h2 className="font-semibold text-sleep">{title}</h2>
      {value && <p className="text-3xl font-semibold tabular-nums">{value}</p>}
      <p className="text-muted">{children}</p>
    </>
  );
}

function Content({ state, timeZone }: { state: ForecastState; timeZone: string }) {
  if (state.status === 'loading')
    return <Text title="Próximo sono">Lendo os últimos 14 dias.</Text>;
  if (state.status === 'error')
    return (
      <>
        <Text title="Próximo sono">Não foi possível ler os últimos dias.</Text>
        <Button variant="secondary" className="mt-2" onClick={state.retry}>
          Tentar de novo
        </Button>
      </>
    );
  const { forecast, base } = state;
  const between = (low: number, high: number) =>
    `${formatTime(low, timeZone)} a ${formatTime(high, timeZone)}`;
  switch (forecast.kind) {
    case 'no-reference':
      return (
        <Text title="Próximo sono">
          Não há referência para esta idade. Você pode definir o tempo acordado nos ajustes de sono.
        </Text>
      );
    case 'no-sleep':
      return <Text title="Próximo sono">Registre um sono para receber a primeira estimativa.</Text>;
    case 'stale':
      return (
        <Text title="Próximo sono">
          Faz tempo desde o último sono registrado. A estimativa volta no próximo registro.
        </Text>
      );
    case 'night':
      return <Text title="É noite">A estimativa volta quando o dia começar.</Text>;
    case 'asleep':
      return (
        <Text title="Depois de acordar">
          Deve aguentar acordado de {formatDuration(forecast.awakeLow)} a{' '}
          {formatDuration(forecast.awakeHigh)}.
        </Text>
      );
    case 'range':
      return (
        <>
          {forecast.late ? (
            <Text title="Observe os sinais de sono">
              Já passou do tempo acordado comum para a idade.
            </Text>
          ) : (
            <Text title="Próximo sono" value={between(forecast.low, forecast.high)}>
              Faixa ampla da idade. Até 8 semanas o sono é irregular: siga os sinais, não o relógio.
            </Text>
          )}
          {base && (
            <p className="text-sm text-muted">
              <RangeSource base={base} />
            </p>
          )}
        </>
      );
    case 'estimate': {
      const what = forecast.next === 'nap' ? 'Próxima soneca' : 'Sono da noite';
      return forecast.late ? (
        <Text title="Observe os sinais de sono">
          {what}: a estimativa era {between(forecast.low, forecast.high)} e já passou.
        </Text>
      ) : (
        <Text title={what} value={between(forecast.low, forecast.high)}>
          Mais provável às {formatTime(forecast.at, timeZone)}.{' '}
          {confidenceLabels[forecast.confidence]}. É uma estimativa: siga os sinais de sono.
        </Text>
      );
    }
  }
}
