import { Lightbulb } from 'lucide-react';
import { Link } from 'react-router';
import type { Evidence, Insight, InsightId } from '@/domain/insights/insights';
import { shortDate } from '@/domain/time/period';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { EmptyState } from '@/ui/states';

interface InsightsScreenProps {
  insights: readonly Insight[];
  dismissed: number;
  onDismiss: (id: InsightId) => void;
  onRestore: () => void;
}

export function InsightsScreen({ insights, dismissed, onDismiss, onRestore }: InsightsScreenProps) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Descobertas</h1>
      <p className="text-muted">
        Compara os últimos 7 dias completos com os 7 anteriores. Mostra o que mudou, e não o motivo.
      </p>
      {insights.length === 0 ? (
        <EmptyState icon={<Lightbulb size={32} />} title="Nenhuma mudança para mostrar">
          Aparece algo aqui quando a rotina muda bastante e há registros em pelo menos 4 ou 5 dias
          de cada semana.
        </EmptyState>
      ) : (
        insights.map((insight) => (
          <Card key={insight.id}>
            <section aria-label={insight.title} className="flex flex-col gap-3">
              <h2 className="text-xl font-semibold">{insight.title}</h2>
              <p>{insight.text}</p>
              <p className="text-sm text-muted">
                Registros em {insight.recent.length} de 7 dias, e em {insight.previous.length} de 7
                na semana anterior.
              </p>
              <details>
                <summary className="flex min-h-12 cursor-pointer items-center font-semibold text-accent">
                  Ver os dias usados
                </summary>
                <Days title="Últimos 7 dias" days={insight.recent} types={insight.types} />
                <Days title="7 dias anteriores" days={insight.previous} types={insight.types} />
              </details>
              <Button variant="ghost" onClick={() => onDismiss(insight.id)}>
                Dispensar
              </Button>
            </section>
          </Card>
        ))
      )}
      {dismissed > 0 && (
        <Button variant="secondary" onClick={onRestore}>
          Mostrar as dispensadas
        </Button>
      )}
    </div>
  );
}

function Days(props: { title: string; days: readonly Evidence[]; types: Insight['types'] }) {
  const { title, days, types } = props;
  return (
    <div className="mt-2">
      <h3 className="text-sm text-muted">{title}</h3>
      <ul className="divide-y divide-line">
        {days.map(({ date, value }) => (
          <li key={date}>
            <Link
              to={`/historico?ver=dia&data=${date}&tipos=${types.join(',')}`}
              className="flex min-h-12 items-center justify-between gap-3"
            >
              <span className="text-accent underline underline-offset-4">{shortDate(date)}</span>
              <span className="tabular-nums">{value}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
