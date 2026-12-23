import { sideTotals } from '../feeding/nursing';
import { asleepTime } from '../sleep/sleep';
import { formatDuration, formatTime } from '../time/clock';
import type {
  Acceptance,
  ActivityData,
  ActivityKind,
  BabyEvent,
  Consistency,
  DoseUnit,
  EventType,
  MeasurementData,
  Milk,
  PoopColor,
  Side,
  SleepKind,
  Symptom,
  TemperatureSite,
} from './event';

/** Nome de cada tipo nos filtros. */
export const typeLabels: Record<EventType, string> = {
  sleep: 'Sono',
  nursing: 'Peito',
  bottle: 'Mamadeira',
  solids: 'Refeição',
  diaper: 'Fralda',
  measurement: 'Medidas',
  temperature: 'Temperatura',
  medicine: 'Remédio',
  pumping: 'Ordenha',
  tummyTime: 'Bruços',
  activity: 'Atividade',
  potty: 'Penico',
  contraction: 'Contração',
};

export const kindLabels: Record<SleepKind, string> = { nap: 'Soneca', night: 'Sono da noite' };
export const sideLabels: Record<Side, string> = { left: 'Esquerdo', right: 'Direito' };
export const milkLabels: Record<Milk, string> = {
  breast: 'Leite materno',
  formula: 'Fórmula',
  mixed: 'Misto',
  other: 'Outro',
};
export const colorLabels: Record<PoopColor, string> = {
  yellow: 'Amarelo',
  green: 'Verde',
  brown: 'Marrom',
  black: 'Preto',
  red: 'Vermelho',
  white: 'Branco ou cinza',
};
export const consistencyLabels: Record<Consistency, string> = {
  liquid: 'Líquido',
  soft: 'Pastoso',
  firm: 'Firme',
};

export const eventTypes = Object.keys(typeLabels) as EventType[];

export const siteLabels: Record<TemperatureSite, string> = {
  axillary: 'Axila',
  ear: 'Ouvido',
  forehead: 'Testa',
  oral: 'Boca',
  rectal: 'Retal',
};
export const unitLabels: Record<DoseUnit, string> = {
  ml: 'ml',
  drops: 'gotas',
  mg: 'mg',
  tablet: 'comprimido',
  puff: 'jato',
  application: 'aplicação',
};
export const acceptanceLabels: Record<Acceptance, string> = {
  liked: 'Gostou',
  unsure: 'Ficou na dúvida',
  refused: 'Não quis',
};
export const symptomLabels: Record<Symptom, string> = {
  rash: 'Manchas ou coceira na pele',
  swelling: 'Inchaço nos lábios, no rosto ou na língua',
  vomiting: 'Vômito',
  diarrhea: 'Diarreia',
  cough: 'Tosse ou chiado',
  breathing: 'Dificuldade para respirar',
  drowsy: 'Muito sonolento ou mole',
  other: 'Outro',
};

export const activityLabels: Record<ActivityKind, string> = {
  bath: 'Banho',
  walk: 'Passeio',
  reading: 'Leitura',
  play: 'Brincadeira',
  custom: 'Outra',
};
export const activityName = ({ kind, name }: ActivityData) => name ?? activityLabels[kind];

/** "7,45": vírgula decimal, sem zeros à toa. */
export const formatNumber = (value: number, digits = 2) =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: digits });
export const formatTemperature = (tenths: number) =>
  `${(tenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1 })} °C`;
export const formatDose = (dose: number, unit: DoseUnit) =>
  `${formatNumber(dose)} ${unitLabels[unit]}`;
export const formatMeasures = ({ weightG, heightMm, headMm }: MeasurementData) =>
  [
    weightG !== null && `${formatNumber(weightG / 1000, 3)} kg`,
    heightMm !== null && `${formatNumber(heightMm / 10, 1)} cm`,
    headMm !== null && `cabeça ${formatNumber(headMm / 10, 1)} cm`,
  ]
    .filter(Boolean)
    .join(' · ');

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** "14:00" ou, com fim, "14:00 às 14:20". */
const span = ({ startAt, endAt }: BabyEvent, timeZone: string) =>
  [startAt, ...(endAt === null ? [] : [endAt])].map((at) => formatTime(at, timeZone)).join(' às ');
const lasted = ({ startAt, endAt }: BabyEvent) => endAt !== null && formatDuration(endAt - startAt);
const list = (...parts: (string | false | null)[]) => parts.filter(Boolean).join(' · ');

/** Único texto de cada registro, igual em todas as telas. */
export function describe(event: BabyEvent, timeZone: string) {
  const start = formatTime(event.startAt, timeZone);
  switch (event.type) {
    case 'sleep': {
      const wakings = Object.keys(event.data.wakings).length;
      return {
        title: kindLabels[event.data.kind],
        time: `${start} às ${formatTime(event.endAt, timeZone)}`,
        detail: list(
          formatDuration(asleepTime(event)),
          wakings > 0 && plural(wakings, 'despertar', 'despertares'),
          event.note,
        ),
      };
    }
    case 'nursing': {
      const { left, right, total } = sideTotals(event.data.segments);
      return {
        title: 'Peito',
        time: start,
        detail: list(
          formatDuration(total),
          left > 0 && `esquerdo ${formatDuration(left)}`,
          right > 0 && `direito ${formatDuration(right)}`,
          event.note,
        ),
      };
    }
    case 'bottle':
      return {
        title: 'Mamadeira',
        time: start,
        detail: list(`${event.data.amountMl} ml`, milkLabels[event.data.milk], event.note),
      };
    case 'diaper': {
      const { pee, poop, color, consistency } = event.data;
      return {
        title: pee && poop ? 'Xixi e cocô' : pee ? 'Xixi' : 'Cocô',
        time: start,
        detail: list(
          color && colorLabels[color],
          consistency && consistencyLabels[consistency],
          event.note,
        ),
      };
    }
    case 'measurement':
      return {
        title: 'Medidas',
        time: start,
        detail: list(formatMeasures(event.data), event.note),
      };
    case 'temperature':
      return {
        title: formatTemperature(event.data.tenths),
        time: start,
        detail: list('Temperatura', siteLabels[event.data.site].toLowerCase(), event.note),
      };
    case 'medicine': {
      const { name, dose, unit, nextAt } = event.data;
      return {
        title: name,
        time: start,
        detail: list(
          'Remédio',
          formatDose(dose, unit),
          nextAt !== null && `próximo às ${formatTime(nextAt, timeZone)}`,
          event.note,
        ),
      };
    }
    case 'solids': {
      const { foods, symptoms } = event.data;
      return {
        title: 'Refeição',
        time: start,
        detail: list(
          foods.map(({ name }) => name).join(', '),
          symptoms.length > 0 && plural(symptoms.length, 'sintoma', 'sintomas'),
          event.note,
        ),
      };
    }
    case 'pumping': {
      const { leftMl, rightMl, totalMl } = event.data;
      return {
        title: 'Ordenha',
        time: span(event, timeZone),
        detail: list(
          `${totalMl} ml`,
          leftMl !== null && `esquerdo ${leftMl} ml`,
          rightMl !== null && `direito ${rightMl} ml`,
          lasted(event),
          event.note,
        ),
      };
    }
    case 'contraction':
    case 'tummyTime':
      return {
        title: typeLabels[event.type],
        time: span(event, timeZone),
        detail: list(lasted(event), event.note),
      };
    case 'activity':
      return {
        title: activityName(event.data),
        time: span(event, timeZone),
        detail: list(lasted(event), event.note),
      };
    case 'potty': {
      const { pee, poop } = event.data;
      return {
        title: 'Penico',
        time: start,
        detail: list(
          pee && poop ? 'xixi e cocô' : pee ? 'xixi' : poop ? 'cocô' : 'sentou e não fez',
          event.note,
        ),
      };
    }
  }
}
