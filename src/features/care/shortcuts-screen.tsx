import { X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { typeLabels } from '@/domain/events/describe';
import { ACTIVITY_NAME_MAX } from '@/domain/events/event';
import {
  DEFAULT_CARE,
  MAX_ACTIVITIES,
  shortcutSchema,
  withActivity,
  type CareSettings,
} from '@/domain/family/care';
import { Button, IconButton } from '@/ui/button';
import { Card } from '@/ui/card';
import { Checkbox } from '@/ui/checkbox';
import { TextField } from '@/ui/field';

interface ShortcutsScreenProps {
  settings: CareSettings | null;
  editable: boolean;
  onSave: (settings: CareSettings) => void;
}

export function ShortcutsScreen({ settings, editable, onSave }: ShortcutsScreenProps) {
  const { hidden, activities } = settings ?? DEFAULT_CARE;
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const add = (event: FormEvent) => {
    event.preventDefault();
    const next = withActivity(activities, name);
    if (!next) {
      setError(
        activities.length >= MAX_ACTIVITIES
          ? `O limite é de ${MAX_ACTIVITIES} atividades.`
          : name.trim()
            ? 'Esta atividade já está na lista.'
            : 'Escreva o nome da atividade.',
      );
      return;
    }
    setError(undefined);
    setName('');
    onSave({ hidden, activities: next });
  };
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Atalhos e atividades</h1>
      <p className="text-muted">
        {editable
          ? 'Valem para toda a família. Tirar um atalho não apaga nenhum registro.'
          : 'Você só acompanha. Quem cuida da criança pode mudar estes ajustes.'}
      </p>
      <fieldset disabled={!editable} className="flex min-w-0 flex-col gap-6">
        <legend className="sr-only">Atalhos e atividades</legend>
        <Card>
          <h2 className="font-semibold">Mostrar na tela inicial</h2>
          <div className="mt-2 grid grid-cols-2 gap-x-4">
            {shortcutSchema.options.map((type) => (
              <Checkbox
                key={type}
                checked={!hidden.includes(type)}
                onChange={(shown) =>
                  onSave({
                    activities,
                    hidden: shown ? hidden.filter((other) => other !== type) : [...hidden, type],
                  })
                }
              >
                {typeLabels[type]}
              </Checkbox>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="font-semibold">Atividades da família</h2>
          <p className="text-sm text-muted">
            Aparecem junto de banho, passeio, leitura e brincadeira.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {activities.map((activity) => (
              <li key={activity} className="flex items-center gap-2 py-1">
                <span className="min-w-0 flex-1 break-words">{activity}</span>
                {editable && (
                  <IconButton
                    label={`Tirar ${activity}`}
                    icon={<X aria-hidden size={20} />}
                    onClick={() =>
                      onSave({
                        hidden,
                        activities: activities.filter((other) => other !== activity),
                      })
                    }
                  />
                )}
              </li>
            ))}
          </ul>
          {editable && (
            <form noValidate onSubmit={add} className="mt-3 flex flex-col gap-3">
              <TextField
                label="Nova atividade"
                value={name}
                maxLength={ACTIVITY_NAME_MAX}
                autoComplete="off"
                error={error}
                onChange={setName}
              />
              <Button type="submit" variant="secondary">
                Adicionar
              </Button>
            </form>
          )}
        </Card>
      </fieldset>
    </div>
  );
}
