import { plural } from '../events/describe';
import { formatDuration, formatTime, MINUTE } from '../time/clock';
import type { Base, Confidence, Evaluation, Forecast } from './prediction';
import type { SleepSettings } from './settings';

export const confidenceLabels: Record<Confidence, string> = {
  low: 'Confiança baixa',
  medium: 'Confiança média',
  high: 'Confiança alta',
};

export const sleepLabels = { nap: 'Soneca', night: 'Noite' } as const;

/** Motivos na ordem do cálculo. Cada frase corresponde a um passo que de fato foi aplicado. */
export function explain(
  forecast: Extract<Forecast, { kind: 'estimate' }>,
  base: Base,
  settings: SleepSettings | null,
  { comparisons }: Evaluation,
  timeZone: string,
): string[] {
  const { method, window, wokeAt, shortNapCut, plan } = forecast;
  const range = `${formatDuration(base.min)} a ${formatDuration(base.max)}`;
  const reasons = [`Acordou às ${formatTime(wokeAt, timeZone)}.`];
  if (method === 'manual') reasons.push(`Sua família definiu ${range} acordado.`);
  else reasons.push(`Para a idade, a referência é ficar acordado de ${range}.`);
  if (method === 'age')
    reasons.push(
      `Nos últimos ${plural(comparisons.length, 'sono comparado', 'sonos comparados')}, a referência da idade acertou tanto quanto o histórico, ou mais. Por isso é ela que vale agora.`,
    );
  if (method === 'personal' && window.personal !== null)
    reasons.push(
      `Nos últimos 14 dias, o mais comum nesta parte do dia foi ${formatDuration(window.personal)}. O histórico pesou ${Math.round(window.weight * 100)}%, com ${plural(window.sample, 'intervalo', 'intervalos')} entre sonos.`,
    );
  if (method === 'personal' && window.personal === null)
    reasons.push('Ainda não há histórico suficiente: por enquanto vale só a referência da idade.');
  if (shortNapCut > 0.005)
    reasons.push(
      `A última soneca foi curta, então a espera ficou ${Math.round(shortNapCut * 100)}% menor.`,
    );
  const adjust = settings?.adjust ?? 0;
  if (adjust !== 0 && method !== 'manual')
    reasons.push(
      `Sua família ajustou a estimativa em ${adjust > 0 ? '+' : '−'}${formatDuration(Math.abs(adjust) * MINUTE)}.`,
    );
  reasons.push(
    forecast.next === 'night'
      ? 'Outra soneca deixaria a noite tarde, então o próximo sono deve ser o da noite.'
      : `O dia deve ter ${plural(plan.naps, 'soneca', 'sonecas')}${settings?.naps != null ? ', como sua família definiu' : ', o que melhor chega à hora de dormir'}.`,
  );
  return reasons;
}
