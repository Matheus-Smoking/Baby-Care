import { FEVER_SOURCE } from '@/domain/health/health';
import { SourceLink, Sources } from '@/ui/source-link';

export function AttentionNotice() {
  return (
    <p role="alert" className="rounded-2xl border-2 border-danger px-4 py-3">
      <strong>Procure atendimento médico.</strong> Antes dos 3 meses, temperatura acima de 38 °C ou
      abaixo de 35,5 °C é sinal de alerta.
      <Sources>
        <SourceLink {...FEVER_SOURCE} />
      </Sources>
    </p>
  );
}
