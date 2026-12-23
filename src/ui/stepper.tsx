import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { IconButton } from './button';
import { Field, inputClass } from './field';

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  unit: string;
}

export function Stepper({ label, value, onChange, min, max, step, unit }: StepperProps) {
  // Rascunho só enquanto a pessoa digita: permite apagar o campo sem gravar um valor inválido.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (next: number) => {
    setDraft(null);
    onChange(Math.min(max, Math.max(min, next)));
  };
  const commitDraft = () => {
    if (draft === null) return;
    const typed = Number.parseInt(draft, 10);
    commit(Number.isNaN(typed) ? value : typed);
  };
  return (
    <Field label={`${label} (${unit})`} hint={`De ${min} a ${max} ${unit}`}>
      {(control) => (
        <div className="flex items-center gap-2">
          <IconButton
            label={`Diminuir ${step} ${unit}`}
            icon={<Minus aria-hidden />}
            disabled={value <= min}
            onClick={() => commit(value - step)}
          />
          <input
            {...control}
            inputMode="numeric"
            value={draft ?? String(value)}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
            onBlur={commitDraft}
            onKeyDown={(e) => e.key === 'Enter' && commitDraft()}
            className={`${inputClass} text-center text-xl font-semibold tabular-nums`}
          />
          <IconButton
            label={`Aumentar ${step} ${unit}`}
            icon={<Plus aria-hidden />}
            disabled={value >= max}
            onClick={() => commit(value + step)}
          />
        </div>
      )}
    </Field>
  );
}
