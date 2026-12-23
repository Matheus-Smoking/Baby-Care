import { Camera } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from './button';
import { resizePhoto } from './resize-image';

interface PhotoFieldProps {
  label: string;
  photo: string | null;
  onChange: (dataUrl: string | null) => void;
}

/** Uma foto por registro, reduzida no aparelho e sem local nem outros metadados. */
export function PhotoField({ label, photo, onChange }: PhotoFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    try {
      const resized = await resizePhoto(file);
      setError(null);
      onChange(resized);
    } catch {
      setError('Não foi possível usar esta imagem. Tente uma foto JPG ou PNG.');
    }
  };
  return (
    <div>
      <p className="mb-1.5 font-semibold">{label}</p>
      {photo && (
        <img src={photo} alt={label} className="mb-2 max-h-64 rounded-2xl object-contain" />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={label}
        onChange={(event) => {
          void choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => input.current?.click()}>
          <Camera aria-hidden size={20} />
          {photo ? 'Trocar foto' : 'Adicionar foto'}
        </Button>
        {photo && (
          <Button variant="ghost" onClick={() => onChange(null)}>
            Tirar foto do registro
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
