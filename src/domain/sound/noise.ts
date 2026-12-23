/** Sons gerados por cálculo, sem arquivo de áudio. Cada um vira um trecho que se repete. */
export const SOUNDS = ['white', 'pink', 'brown', 'rain', 'heart'] as const;
export type Sound = (typeof SOUNDS)[number];
export const soundLabels: Record<Sound, string> = {
  white: 'Ruído branco',
  pink: 'Ruído rosa',
  brown: 'Ruído marrom',
  rain: 'Chuva',
  heart: 'Batimento',
};

const LOOP_SECONDS = 12;
const FADE_SECONDS = 1;
const BEATS_PER_MINUTE = 60;
/** Pico igual para todos: a troca de som não dá susto. */
export const PEAK = 0.8;

type Random = () => number;
const white = (random: Random) => () => random() * 2 - 1;

/** Rosa pela soma de fontes que mudam cada vez mais devagar (método de Voss e McCartney). */
function pink(random: Random) {
  const rows = Array.from({ length: 12 }, white(random));
  let step = 0;
  return () => {
    step = (step + 1) % (1 << rows.length);
    for (let row = 0; row < rows.length; row += 1)
      if (step % (1 << row) === 0) rows[row] = random() * 2 - 1;
    return rows.reduce((sum, value) => sum + value, 0) / rows.length;
  };
}

/** Marrom: soma acumulada, com um freio que a impede de fugir do zero. */
function brown(random: Random) {
  let level = 0;
  return () => (level = level * 0.996 + (random() * 2 - 1) * 0.06);
}

/** Fundo rosa com gotas curtas em instantes aleatórios. */
function rain(random: Random, rate: number) {
  const base = pink(random);
  const decay = Math.exp(-1 / (rate * 0.004));
  let drop = 0;
  return () => {
    if (random() < 90 / rate) drop = 0.15 + random() * 0.25;
    drop *= decay;
    return base() + drop * (random() * 2 - 1);
  };
}

/** Duas batidas graves por ciclo. */
function heart(rate: number, length: number) {
  const beat = (60 / BEATS_PER_MINUTE) * rate;
  const thump = (at: number, frequency: number) =>
    at < 0
      ? 0
      : Math.sin(2 * Math.PI * frequency * at) * Math.min(1, at / 0.01) * Math.exp(-at * 18);
  return Float32Array.from({ length }, (_, i) => {
    const at = (i % beat) / rate;
    return thump(at, 55) + 0.7 * thump(at - 0.32, 65);
  });
}

function normalized(samples: Float32Array) {
  let mean = 0;
  for (const value of samples) mean += value / samples.length;
  let peak = 0;
  for (const value of samples) peak = Math.max(peak, Math.abs(value - mean));
  return samples.map((value) => ((value - mean) / (peak || 1)) * PEAK);
}

/** Trecho que se repete sem estalo: o fim é misturado com o que viria antes do começo. */
export function soundLoop(sound: Sound, rate: number, random: Random): Float32Array {
  const length = LOOP_SECONDS * rate;
  if (sound === 'heart') return normalized(heart(rate, length));
  const next = { white, pink, brown, rain }[sound](random, rate);
  const fade = FADE_SECONDS * rate;
  const raw = Float32Array.from({ length: length + fade }, next);
  const loop = raw.slice(0, length);
  for (let i = 0; i < fade; i += 1) {
    const turn = ((i / fade) * Math.PI) / 2;
    loop[i] = (raw[i] ?? 0) * Math.sin(turn) + (raw[length + i] ?? 0) * Math.cos(turn);
  }
  return normalized(loop);
}
