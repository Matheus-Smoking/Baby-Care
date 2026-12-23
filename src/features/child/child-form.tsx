import { useState, type FormEvent, type ReactNode } from 'react';
import {
  checkChild,
  type Child,
  type ChildDetails,
  type ChildDraft,
  type ChildErrors,
} from '@/domain/family/child';
import type { CivilDate } from '@/domain/time/civil-date';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';

const sexOptions = [
  { value: '', label: 'Não informar' },
  { value: 'female', label: 'Menina' },
  { value: 'male', label: 'Menino' },
] as const;

interface ChildFormProps {
  child?: Child;
  today: CivilDate;
  submitLabel: string;
  disabled?: boolean;
  onSubmit: (details: ChildDetails) => void;
  children?: ReactNode;
}

export function ChildForm({
  child,
  today,
  submitLabel,
  disabled,
  onSubmit,
  children,
}: ChildFormProps) {
  const [draft, setDraft] = useState<ChildDraft>({
    name: child?.name ?? '',
    birthDate: child?.birthDate ?? '',
    dueDate: child?.dueDate ?? '',
    sexForCurves: child?.sexForCurves ?? '',
  });
  const [early, setEarly] = useState(Boolean(child?.dueDate));
  const [errors, setErrors] = useState<ChildErrors>({});
  const set = <K extends keyof ChildDraft>(key: K, value: ChildDraft[K]) =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = checkChild({ ...draft, dueDate: early ? draft.dueDate : '' }, today);
    setErrors(result.ok ? {} : result.errors);
    if (result.ok) onSubmit(result.details);
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <TextField
        label="Nome ou apelido"
        autoComplete="off"
        value={draft.name}
        onChange={(value) => set('name', value)}
        error={errors.name}
      />
      <TextField
        label="Data de nascimento"
        type="date"
        max={today}
        value={draft.birthDate}
        onChange={(value) => set('birthDate', value)}
        error={errors.birthDate}
      />
      <Checkbox checked={early} onChange={setEarly}>
        Nasceu antes de 37 semanas
      </Checkbox>
      {early && (
        <TextField
          label="Data prevista do parto"
          type="date"
          hint="Usada para calcular a idade corrigida até os 2 anos."
          value={draft.dueDate}
          onChange={(value) => set('dueDate', value)}
          error={errors.dueDate}
        />
      )}
      <div>
        <SegmentedControl
          label="Sexo (opcional)"
          options={sexOptions}
          value={draft.sexForCurves}
          onChange={(value) => set('sexForCurves', value)}
        />
        <p className="mt-1.5 text-sm text-muted">
          Serve só para escolher a curva de crescimento da OMS.
        </p>
      </div>
      {children}
      <Button type="submit" disabled={disabled}>
        {submitLabel}
      </Button>
    </form>
  );
}
