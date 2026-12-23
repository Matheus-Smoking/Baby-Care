import { Square, Volume2 } from 'lucide-react';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { GUIDES } from '@/domain/guides/guides';
import { soundLabels, SOUNDS, type Sound } from '@/domain/sound/noise';
import { formatTime } from '@/domain/time/clock';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { SegmentedControl } from '@/ui/segmented-control';
import { getPlaying, observePlaying, playSound, stopSound } from './player';

/** Só o ganho do aplicativo: o volume final depende do aparelho. Não existe opção "alto". */
const volumes = [
  { value: '0.08', label: 'Baixo' },
  { value: '0.16', label: 'Médio' },
] as const;
const timers = [
  { value: '15', label: '15' },
  { value: '30', label: '30' },
  { value: '60', label: '60' },
  { value: 'none', label: 'Nunca' },
] as const;

interface SoundsScreenProps {
  timeZone: string;
  /** Orientação de volume e distância, com fonte. */
  sources: ReactNode;
}

export function SoundsScreen({ timeZone, sources }: SoundsScreenProps) {
  const playing = useSyncExternalStore(observePlaying, getPlaying);
  const [volume, setVolume] = useState<(typeof volumes)[number]['value']>('0.08');
  const [timer, setTimer] = useState<(typeof timers)[number]['value']>('30');
  const [failed, setFailed] = useState(false);
  const play = (sound: Sound) => {
    setFailed(false);
    playSound(sound, Number(volume), timer === 'none' ? null : Number(timer)).catch(() =>
      setFailed(true),
    );
  };
  const advice = GUIDES.find(({ id }) => id === 'ruido')?.points ?? [];
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Sons para dormir</h1>
      <Card className="flex flex-col gap-4">
        <SegmentedControl label="Volume" options={volumes} value={volume} onChange={setVolume} />
        <SegmentedControl
          label="Desligar sozinho (minutos)"
          options={timers}
          value={timer}
          onChange={setTimer}
        />
        <div role="group" aria-label="Som" className="grid grid-cols-2 gap-2">
          {SOUNDS.map((sound) => (
            <Button
              key={sound}
              variant={playing?.sound === sound ? 'primary' : 'secondary'}
              aria-pressed={playing?.sound === sound}
              className="px-2"
              onClick={() => play(sound)}
            >
              {soundLabels[sound]}
            </Button>
          ))}
        </div>
        <p role="status" className="flex items-center gap-2 text-muted">
          {playing ? (
            <>
              <Volume2 aria-hidden size={20} />
              {soundLabels[playing.sound]}
              {playing.endsAt === null
                ? ', até você parar'
                : `, até ${formatTime(playing.endsAt, timeZone)}`}
            </>
          ) : (
            'Escolha um som para tocar.'
          )}
        </p>
        {playing && (
          <Button variant="secondary" onClick={stopSound}>
            <Square aria-hidden size={18} />
            Parar
          </Button>
        )}
        {failed && (
          <p role="alert" className="text-danger">
            O navegador não deixou tocar. Toque de novo ou tente outro navegador.
          </p>
        )}
        <p className="text-sm text-muted">
          Volume e tempo novos valem ao tocar de novo. Alguns celulares param o som quando a tela
          bloqueia: teste no seu antes de contar com ele.
        </p>
      </Card>
      <Card>
        <section aria-label="Uso seguro" className="flex flex-col gap-3">
          <h2 className="font-semibold">Antes de usar</h2>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {advice.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <p>Comece com o volume do aparelho baixo. O aplicativo não mede decibéis.</p>
          {sources}
        </section>
      </Card>
    </div>
  );
}
