import { formatNumber } from '@/domain/events/describe';
import type { PeriodReport } from '@/domain/reports/report';
import { formatDuration } from '@/domain/time/clock';

/** As mesmas contas e textos na tela de relatórios e na página para imprimir. */
export const duration = (value: number | null) =>
  value === null ? 'Sem registro' : value === 0 ? '0 min' : formatDuration(value);
const count = (value: number | null) => (value === null ? 'Sem registro' : formatNumber(value, 1));
const volume = (value: number | null) =>
  value === null ? 'Sem registro' : `${formatNumber(value, 0)} ml`;

export type Reading = { label: string; read: (report: PeriodReport) => string };
export const sleepReadings: Reading[] = [
  { label: 'Sono por dia', read: (r) => duration(r.sleep.asleepPerDay) },
  { label: 'Sonecas por dia', read: (r) => count(r.sleep.napsPerDay) },
  { label: 'Sono por noite', read: (r) => duration(r.sleep.asleepPerNight) },
  { label: 'Despertares por noite', read: (r) => count(r.sleep.wakingsPerNight) },
  { label: 'Maior trecho à noite', read: (r) => duration(r.sleep.longestStretch) },
];
export const feedingReadings: Reading[] = [
  { label: 'Vezes por dia', read: (r) => count(r.feedsPerDay) },
  { label: 'Tempo no peito por dia', read: (r) => duration(r.nursingPerDay) },
  { label: 'Mamadeira por dia', read: (r) => volume(r.bottleMlPerDay) },
  { label: 'Refeições por dia', read: (r) => count(r.mealsPerDay) },
];
export const pumpingReadings: Reading[] = [
  { label: 'Leite retirado por dia', read: (r) => volume(r.pumping.mlPerDay) },
  { label: 'Vezes por dia', read: (r) => count(r.pumping.timesPerDay) },
];
export const tummyReadings: Reading[] = [
  { label: 'Tempo por dia', read: (r) => duration(r.tummy.perDay) },
];
export const diaperReadings: Reading[] = [
  { label: 'Trocas por dia', read: (r) => count(r.changesPerDay) },
  { label: 'Com xixi', read: (r) => count(r.peePerDay) },
  { label: 'Com cocô', read: (r) => count(r.poopPerDay) },
];
