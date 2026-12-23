import { soundLoop, type Sound } from '@/domain/sound/noise';

export interface Playing {
  sound: Sound;
  /** `null`: sem temporizador. */
  endsAt: number | null;
}

/** Some aos poucos: silêncio repentino também acorda. */
const FADE_OUT = 8;
const listeners = new Set<() => void>();
let playing: Playing | null = null;
let context: AudioContext | null = null;
let current: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

function publish(next: Playing | null) {
  playing = next;
  for (const listener of listeners) listener();
}

/** O som continua ao trocar de tela, então o estado vive fora dos componentes. */
export const observePlaying = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const getPlaying = () => playing;

export function stopSound() {
  current?.source.stop();
  current = null;
  publish(null);
}

/** Precisa ser chamado a partir de um toque: o navegador não deixa tocar sozinho. */
export async function playSound(sound: Sound, volume: number, minutes: number | null) {
  context ??= new AudioContext();
  const audio = context;
  await audio.resume();
  current?.source.stop();
  const samples = soundLoop(sound, audio.sampleRate, Math.random);
  const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = audio.createGain();
  const now = audio.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(volume, now + 1);
  source.connect(gain).connect(audio.destination);
  source.start();
  if (minutes !== null) {
    // Agendado no próprio áudio: vale mesmo se o navegador atrasar os relógios da página.
    const end = now + minutes * 60;
    gain.gain.setValueAtTime(volume, end - FADE_OUT);
    gain.gain.linearRampToValueAtTime(0, end);
    source.stop(end);
  }
  const own = { source, gain };
  current = own;
  source.onended = () => {
    if (current === own) stopSound();
  };
  publish({ sound, endsAt: minutes === null ? null : Date.now() + minutes * 60_000 });
}
