import {
  MAX_FOODS,
  recordSchema,
  type ActivityKind,
  type BabyRecord,
  type Milk,
  type TemperatureSite,
} from '../events/event';
import { addDays, civilDateAt } from '../time/civil-date';
import { fromLocal, HOUR, MINUTE } from '../time/clock';

export interface QuickContext {
  now: number;
  timeZone: string;
  /** Leite da última mamadeira, usado quando o texto não diz qual foi. */
  lastMilk: Milk | null;
  /** Atividades criadas pela família. */
  activities: readonly string[];
}
export type QuickResult =
  | {
      ok: true;
      record: BabyRecord;
      /** O que foi completado sem estar no texto: a prévia mostra. */
      assumed: string[];
      /** Palavras que não entraram no registro. */
      ignored: string[];
    }
  | { ok: false; question: string };

export const QUICK_MAX = 200;
export const QUICK_EXAMPLES = [
  'mamadeira de 120 ml de fórmula às 14h30',
  'dormiu das 13h às 14h10',
  'peito esquerdo 10 min às 9h da manhã',
  'xixi e cocô agora',
] as const;

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Texto que vai sendo consumido: o que sobra não foi entendido. */
class Reader {
  rest: string;
  constructor(text: string) {
    this.rest = ` ${text} `;
  }
  take(pattern: RegExp): RegExpExecArray | null {
    const match = pattern.exec(this.rest);
    if (match) {
      const end = match.index + match[0].length;
      this.rest = `${this.rest.slice(0, match.index)} ${this.rest.slice(end)}`;
    }
    return match;
  }
}

class Unclear extends Error {}
const ask = (question: string): never => {
  throw new Unclear(question);
};

// ---- Horários

const CLOCK = String.raw`(?:(\d{1,2})(?::|h)([0-5]\d)|(\d{1,2}) ?(?:h(?:oras?)?|horas?))\b(?: (?:da|de) (manha|madrugada|tarde|noite))?`;
interface Clock {
  hour: number;
  minute: number;
  part: string | undefined;
  /** "03:00" não deixa dúvida; "3h" pode ser de tarde. */
  exact: boolean;
}
function toClock(groups: readonly (string | undefined)[]): Clock {
  const [h1, m, h2, part] = groups;
  const text = h1 ?? h2 ?? '';
  const hour = Number(text);
  if (hour > 23) return ask('Não entendi o horário. Escreva como 14h30.');
  return { hour, minute: Number(m ?? 0), part, exact: text.length === 2 };
}

function hoursOf({ hour, part, exact }: Clock): number[] {
  const afternoon = hour < 12 ? hour + 12 : hour;
  switch (part) {
    case 'manha':
    case 'madrugada':
      return [hour === 12 ? 0 : hour];
    case 'tarde':
      return [afternoon];
    case 'noite':
      return hour === 12 ? [0] : [hour < 5 ? hour : afternoon];
    default:
      return exact || hour === 0 || hour >= 12 ? [hour] : [hour, hour + 12];
  }
}

/** Instantes possíveis no dia, sem os que ainda não chegaram. */
function resolve(clock: Clock, yesterday: boolean, { now, timeZone }: QuickContext): number {
  const today = civilDateAt(now, timeZone);
  const date = yesterday ? addDays(today, -1) : today;
  const found = hoursOf(clock)
    .map((hour) =>
      fromLocal(
        `${date}T${String(hour).padStart(2, '0')}:${String(clock.minute).padStart(2, '0')}`,
        timeZone,
      ),
    )
    .filter((at): at is number => at !== null && at <= now);
  const [first, second] = found;
  if (first === undefined)
    return ask('Esse horário ainda não chegou hoje. Se foi ontem, escreva "ontem".');
  if (second !== undefined)
    return ask(`${clock.hour}h da manhã ou da tarde? Escreva por extenso, ou use 24 horas.`);
  return first;
}

const LENGTH = String.raw`(?:(\d{1,2}) ?h(?:oras?)?(?: ?e? ?(\d{1,2}) ?(?:min(?:utos?)?)?)?|(\d{1,3}) ?min(?:utos?)?)\b`;
const toLength = ([h, m, only]: readonly (string | undefined)[]) =>
  only ? Number(only) * MINUTE : Number(h ?? 0) * HOUR + Number(m ?? 0) * MINUTE;

interface Times {
  startAt: number | null;
  endAt: number | null;
  length: number | null;
  now: boolean;
}

function readTimes(reader: Reader, context: QuickContext): Times {
  const yesterday = reader.take(/ (?:ontem)\b/) !== null;
  reader.take(/ hoje\b/);
  const range = reader.take(new RegExp(` das? ${CLOCK} (?:as|ate as|ate|a) ${CLOCK}`));
  if (range) {
    const from = toClock(range.slice(1, 5));
    const to = toClock(range.slice(5, 9));
    // "das 2h às 3h da tarde": o período dito no fim vale para os dois.
    if (!from.part && to.part && from.hour <= to.hour) from.part = to.part;
    const startAt = resolve(from, yesterday, context);
    let endAt = resolve(to, yesterday && to.hour >= from.hour, context);
    if (endAt <= startAt) endAt = resolve(to, false, context);
    if (endAt <= startAt) return ask('O fim ficou antes do início. Confira os horários.');
    return { startAt, endAt, length: null, now: false };
  }
  const ago =
    reader.take(new RegExp(` ha ${LENGTH}(?: atras)?`)) ??
    reader.take(new RegExp(` ${LENGTH} atras`));
  const during = ago ? null : reader.take(new RegExp(` (?:por|durante) ${LENGTH}`));
  const single = reader.take(new RegExp(` (?:as|a|la pelas|pelas) ${CLOCK}`));
  const bare = during ?? reader.take(new RegExp(` (?:de )?${LENGTH}`));
  const isNow = reader.take(/ (?:agora(?: mesmo)?|acabou de)\b/) !== null;
  const startAt = single
    ? resolve(toClock(single.slice(1)), yesterday, context)
    : ago
      ? context.now - toLength(ago.slice(1))
      : null;
  if (startAt === null && yesterday) return ask('A que horas foi, ontem?');
  return { startAt, endAt: null, length: bare ? toLength(bare.slice(1)) : null, now: isNow };
}

// ---- Assuntos

const MILKS: [RegExp, Milk][] = [
  [/ (?:leite )?matern[oa]\b| leite do peito\b/, 'breast'],
  [/ formula\b/, 'formula'],
  [/ mist[oa]\b/, 'mixed'],
];
const SITES: [RegExp, TemperatureSite][] = [
  [/ (?:n[ao] )?(?:axila|axilar|sovaco)\b/, 'axillary'],
  [/ (?:no )?ouvido\b/, 'ear'],
  [/ (?:na )?testa\b/, 'forehead'],
  [/ (?:na )?boca\b/, 'oral'],
  [/ (?:no )?(?:retal|reto|bumbum)\b/, 'rectal'],
];
const ACTIVITIES: [RegExp, ActivityKind][] = [
  [/ (?:tomou |tomar )?banho\b/, 'bath'],
  [/ (?:passeio|passeou|passear)\b/, 'walk'],
  [/ (?:leitura|leu|lemos|livro|historia)\b/, 'reading'],
  [/ (?:brincadeira|brincou|brincamos|brincar)\b/, 'play'],
];
const SUBJECTS: Record<string, RegExp> = {
  medicine: / (?:remedio|dose|gotas?|xarope|vitamina|antibiotico|comprimido)\b/,
  pumping: / (?:ordenh\w+|tirei leite|tirou leite|bomba de leite|bombinha)\b/,
  nursing: / (?:peito|seio)\b/,
  potty: / penico\b/,
  tummyTime: / (?:de )?brucos\b/,
  sleep: / (?:dormiu|dormindo|dormir|soneca|cochil\w+|sono)\b/,
  temperature: / (?:temperatura|febre|graus|°c?)/,
  measurement: / (?:peso|pesou|pesando|kg|quilos?|altura|comprimento|perimetro|mediu|cm)\b/,
  solids: / (?:comeu|almocou|jantou|papinha|fruta)\b/,
};
const number = (text: string | undefined) => Number((text ?? '').replace(',', '.'));
const pick = <T>(reader: Reader, options: readonly [RegExp, T][]) =>
  options.find(([pattern]) => reader.take(pattern))?.[1] ?? null;

function subjectOf(text: string, activities: readonly string[]): string {
  const found = Object.entries(SUBJECTS)
    .filter(([, pattern]) => pattern.test(text))
    .map(([subject]) => subject);
  const bottle = / mamadeira\b/.test(text);
  if (bottle && !found.includes('pumping')) found.push('bottle');
  if (/ (?:xixi|coco|fralda)\b/.test(text) && !found.includes('potty')) found.push('diaper');
  if (
    ACTIVITIES.some(([pattern]) => pattern.test(text)) ||
    activities.some((name) => text.includes(` ${plain(name)} `))
  )
    found.push('activity');
  // "Mamou 120 ml": volume só existe na mamadeira.
  if (found.length === 0 && / (?:mamou|tomou|mamando)\b/.test(text)) {
    if (/ \d+ ?ml\b/.test(text)) return 'bottle';
    return ask('Foi no peito ou na mamadeira? Escreva o lado ou a quantidade.');
  }
  const [only, second] = found;
  if (!only)
    return ask('Não entendi o que registrar. Tente algo como os exemplos, ou use os botões.');
  if (second) return ask('Parece haver mais de um registro. Escreva um de cada vez.');
  return only;
}

const FILLER =
  /^(?:o|a|os|as|de|do|da|dos|das|no|na|em|e|um|uma|com|ela|ele|bebe|nenem|fez|foi|teve|tomou|mamou|mamada|deu|dei|ml|min|lado|leite|esta|estava|ficou|hoje|so|ao|mais|para|pra|trocou|troquei|troca|por|durante)$/;

function build(reader: Reader, context: QuickContext, original: string) {
  const { now, activities } = context;
  const assumed: string[] = [];
  const subject = subjectOf(reader.rest, activities);
  if (subject === 'medicine')
    return ask('Remédio não entra por texto: use o botão Remédio, que confere a última dose.');
  const pattern = SUBJECTS[subject];
  /** Volume antes dos horários, para "120 ml" não virar outra coisa. */
  const amount = reader.take(/ (\d{1,4}) ?ml\b/);
  const measured = {
    kg: reader.take(/ (\d{1,2}(?:[.,]\d{1,3})?) ?(?:kg|quilos?)\b/),
    cm: reader.take(/ (\d{2,3}(?:[.,]\d)?) ?(?:cm|centimetros)\b/),
    degrees: reader.take(/ (\d{2}(?:[.,]\d)?) ?(?:graus|°c?)/),
  };
  const times = readTimes(reader, context);

  /** Registro de um instante: sem horário no texto, é agora, e a prévia mostra. */
  const moment = () => {
    if (times.startAt === null && !times.now) assumed.push('horário de agora');
    return { startAt: times.startAt ?? now, note: null };
  };
  const span = () => {
    const { startAt, endAt, length } = times;
    if (startAt !== null && endAt !== null) return { startAt, endAt };
    if (startAt !== null && length !== null) {
      if (startAt + length > now)
        return ask('Esse registro ainda não terminou. Confira o horário.');
      return { startAt, endAt: startAt + length };
    }
    return ask('Diga o início e o fim, como "das 13h às 14h10", ou o início e a duração.');
  };
  const optionalSpan = () =>
    times.endAt !== null || (times.length !== null && times.startAt !== null)
      ? span()
      : times.length !== null
        ? ask('A que horas começou?')
        : { startAt: moment().startAt, endAt: null };
  if (pattern && subject !== 'solids') reader.take(pattern);

  switch (subject) {
    case 'bottle': {
      reader.take(/ mamadeira\b/);
      if (!amount) return ask('Quantos ml?');
      const said = pick(reader, MILKS);
      if (!said && !context.lastMilk)
        return ask('Qual leite? Escreva "fórmula", "leite materno" ou "misto".');
      if (!said) assumed.push('mesmo leite da última mamadeira');
      const milk = said ?? context.lastMilk ?? 'other';
      const data = { amountMl: Number(amount[1]), milk };
      return { record: { type: 'bottle', ...moment(), endAt: null, data }, assumed };
    }
    case 'pumping': {
      if (!amount) return ask('Quantos ml saíram?');
      reader.take(/ (?:de )?leite\b/);
      const data = { leftMl: null, rightMl: null, totalMl: Number(amount[1]) };
      return { record: { type: 'pumping', ...optionalSpan(), note: null, data }, assumed };
    }
    case 'nursing': {
      const left = reader.take(/ (?:lado )?esquerdo\b/);
      const right = reader.take(/ (?:lado )?direito\b/);
      if (left && right) return ask('Com os dois lados, use o botão Peito para separar os tempos.');
      if (!left && !right) return ask('Qual lado, esquerdo ou direito?');
      const time = span();
      const side = left ? 'left' : 'right';
      const data = { segments: [{ side, ...time }] };
      return { record: { type: 'nursing', ...time, note: null, data }, assumed };
    }
    case 'sleep': {
      const time = span();
      const night = reader.take(/ (?:a|da|de) noite\b/);
      return { sleep: { ...time, night: night !== null }, assumed };
    }
    case 'diaper': {
      const pee = reader.take(/ xixi\b/) !== null;
      const poop = reader.take(/ coco\b/) !== null;
      reader.take(/ fralda\b/);
      if (!pee && !poop) return ask('Foi xixi, cocô ou os dois?');
      const data = { pee, poop, color: null, consistency: null };
      return { record: { type: 'diaper', ...moment(), endAt: null, data }, assumed };
    }
    case 'potty': {
      const pee = reader.take(/ xixi\b/) !== null;
      const poop = reader.take(/ coco\b/) !== null;
      if (!pee && !poop && !reader.take(/ nao fez(?: nada)?\b/))
        return ask('Fez xixi, cocô ou não fez?');
      const data = { pee, poop };
      return { record: { type: 'potty', ...moment(), endAt: null, data }, assumed };
    }
    case 'tummyTime':
      return { record: { type: 'tummyTime', ...span(), note: null, data: {} }, assumed };
    case 'temperature': {
      const value = measured.degrees ?? reader.take(/ (?:de )?(\d{2}(?:[.,]\d)?)\b/);
      if (!value) return ask('Qual foi a temperatura?');
      const site = pick(reader, SITES);
      if (!site) return ask('Onde mediu? Escreva axila, ouvido, testa, boca ou retal.');
      const data = { tenths: Math.round(number(value[1]) * 10), site };
      return { record: { type: 'temperature', ...moment(), endAt: null, data }, assumed };
    }
    case 'measurement': {
      if (!measured.kg && !measured.cm) return ask('Escreva o valor com a unidade: kg ou cm.');
      const head = reader.take(/ (?:perimetro|cabeca|cefalico)\b/) !== null;
      const mm = measured.cm ? Math.round(number(measured.cm[1]) * 10) : null;
      const data = {
        weightG: measured.kg ? Math.round(number(measured.kg[1]) * 1000) : null,
        heightMm: head ? null : mm,
        headMm: head ? mm : null,
      };
      return { record: { type: 'measurement', ...moment(), endAt: null, data }, assumed };
    }
    case 'activity': {
      const custom = activities.find((name) => reader.rest.includes(` ${plain(name)} `));
      if (custom) reader.rest = reader.rest.replace(` ${plain(custom)} `, '  ');
      const kind = custom ? 'custom' : pick(reader, ACTIVITIES);
      const data = { kind, name: custom ?? null };
      return { record: { type: 'activity', ...optionalSpan(), note: null, data }, assumed };
    }
    default: {
      // Alimentos saem do texto original, com os acentos que a pessoa escreveu.
      const eaten = /comeu\s+(.+)$/i.exec(original)?.[1];
      if (!eaten) return ask('Comeu o quê? Escreva "comeu banana e aveia".');
      const foods = eaten
        .replace(/\s+(?:às|as|há|ha|hoje|ontem|agora|no almoço|no jantar|por)\b.*$/i, '')
        .split(/\s*,\s*|\s+e\s+|\s+com\s+/i)
        .map((name) => name.trim())
        .filter(Boolean);
      if (foods.length === 0 || foods.length > MAX_FOODS) return ask('Quais alimentos?');
      reader.rest = '';
      const data = {
        foods: foods.map((name) => ({ name, acceptance: null })),
        symptoms: [],
        photo: false,
      };
      return { record: { type: 'solids', ...moment(), endAt: null, data }, assumed };
    }
  }
}

/**
 * Interpreta uma frase curta, sem rede e sem inteligência artificial. Na dúvida, pergunta:
 * nunca escolhe entre duas leituras. O resultado é só um rascunho para a pessoa conferir.
 */
export function parseQuick(
  text: string,
  context: QuickContext,
  sleepRecord: (time: { startAt: number; endAt: number; night: boolean }) => BabyRecord,
): QuickResult {
  const original = text
    .slice(0, QUICK_MAX)
    .trim()
    .replace(/[.!]+$/, '');
  const reader = new Reader(
    plain(original)
      .replace(/[;,](?!\d)/g, ' ')
      .replace(/\s+/g, ' '),
  );
  if (/ nao (?!fez(?: nada)? )/.test(reader.rest))
    return { ok: false, question: 'Escreva só o que aconteceu, sem "não".' };
  try {
    const built = build(reader, context, original);
    const draft = 'sleep' in built && built.sleep ? sleepRecord(built.sleep) : built.record;
    const parsed = recordSchema.safeParse(draft);
    if (!parsed.success)
      return { ok: false, question: 'Algum valor está fora do que é aceito. Confira os números.' };
    const ignored = reader.rest.split(' ').filter((word) => word && !FILLER.test(word));
    return { ok: true, record: parsed.data, assumed: built.assumed, ignored };
  } catch (error) {
    if (error instanceof Unclear) return { ok: false, question: error.message };
    throw error;
  }
}
