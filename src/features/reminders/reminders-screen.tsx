import { CalendarPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { LEAD_OPTIONS, type ReminderPrefs } from '@/domain/reminders/reminders';
import { clockOf, minuteOf } from '@/domain/sleep/settings';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { Checkbox } from '@/ui/checkbox';
import { TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';

const leads = LEAD_OPTIONS.map((value) => ({ value: `${value}` as const, label: `${value}` }));
const kinds = [
  { key: 'sleep', label: 'Próximo sono' },
  { key: 'feeding', label: 'Próxima alimentação' },
  { key: 'medicine', label: 'Próxima dose que você informou' },
] as const;

export type Permission = 'granted' | 'denied' | 'default' | 'unsupported';

interface RemindersScreenProps {
  prefs: ReminderPrefs;
  permission: Permission;
  onChange: (prefs: ReminderPrefs) => void;
  onAskPermission: () => void;
  onCalendar: (reminder: { title: string; minute: number }) => void;
}

export function RemindersScreen(props: RemindersScreenProps) {
  const { prefs, permission, onChange, onAskPermission, onCalendar } = props;
  const setQuiet = (part: Partial<Record<'start' | 'end', string>>) => {
    const start = part.start === undefined ? prefs.quiet?.start : minuteOf(part.start);
    const end = part.end === undefined ? prefs.quiet?.end : minuteOf(part.end);
    if (start != null && end != null) onChange({ ...prefs, quiet: { start, end } });
  };
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Lembretes</h1>
      <p className="rounded-2xl bg-sunken px-4 py-3">
        <strong>Só avisam com o Baby Care aberto.</strong> Com ele fechado, ou há muito tempo em
        segundo plano, o aviso pode não chegar. Para o que não pode falhar, use o alarme do celular.
      </p>
      <Card className="flex flex-col gap-4">
        <fieldset>
          <legend className="font-semibold">Avisar neste aparelho</legend>
          {kinds.map(({ key, label }) => (
            <Checkbox
              key={key}
              checked={prefs[key]}
              onChange={(on) => onChange({ ...prefs, [key]: on })}
            >
              {label}
            </Checkbox>
          ))}
        </fieldset>
        <SegmentedControl
          label="Avisar antes do sono e da alimentação (minutos)"
          options={leads}
          value={`${prefs.lead}`}
          onChange={(value) =>
            onChange({ ...prefs, lead: LEAD_OPTIONS.find((o) => `${o}` === value) ?? prefs.lead })
          }
        />
        <p className="text-sm text-muted">Sono e alimentação são estimativas. Siga os sinais.</p>
      </Card>
      <Card className="flex flex-col gap-4">
        <Checkbox
          checked={prefs.quiet !== null}
          onChange={(on) => onChange({ ...prefs, quiet: on ? { start: 1320, end: 360 } : null })}
        >
          Não avisar em um horário
        </Checkbox>
        {prefs.quiet && (
          <>
            <TextField
              type="time"
              label="Das"
              value={clockOf(prefs.quiet.start)}
              onChange={(start) => setQuiet({ start })}
            />
            <TextField
              type="time"
              label="Até"
              value={clockOf(prefs.quiet.end)}
              onChange={(end) => setQuiet({ end })}
            />
            <p className="text-sm text-muted">Vale para todos os avisos, inclusive de remédio.</p>
          </>
        )}
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">Notificação do aparelho</h2>
        {permission === 'granted' && (
          <p>Liberada. O aviso aparece mesmo com outra aba na frente.</p>
        )}
        {permission === 'default' && (
          <>
            <p>Sem ela, o aviso aparece só dentro do aplicativo.</p>
            <Button variant="secondary" onClick={onAskPermission}>
              Permitir notificações
            </Button>
          </>
        )}
        {permission === 'denied' && (
          <p>
            Bloqueada neste navegador. O aviso aparece dentro do aplicativo. Para mudar, use as
            permissões do site no navegador.
          </p>
        )}
        {permission === 'unsupported' && (
          <p>Este navegador não tem notificações. O aviso aparece dentro do aplicativo.</p>
        )}
      </Card>
      <CalendarForm onCalendar={onCalendar} />
    </div>
  );
}

function CalendarForm({ onCalendar }: Pick<RemindersScreenProps, 'onCalendar'>) {
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('08:00');
  const [error, setError] = useState<string>();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const minute = minuteOf(time);
    if (!title.trim() || minute === null) {
      setError('Escreva o lembrete e escolha o horário.');
      return;
    }
    setError(undefined);
    onCalendar({ title: title.trim(), minute });
  };
  return (
    <Card>
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <h2 className="font-semibold">Horário fixo, todo dia</h2>
        <p className="text-sm text-muted">
          Gera um arquivo para o calendário do celular, que avisa mesmo com o Baby Care fechado.
          Depois, mude ou apague por lá.
        </p>
        <TextField
          label="Lembrete"
          value={title}
          maxLength={60}
          autoComplete="off"
          error={error}
          onChange={setTitle}
        />
        <TextField type="time" label="Horário" value={time} onChange={setTime} />
        <Button type="submit" variant="secondary">
          <CalendarPlus aria-hidden size={20} />
          Baixar para o calendário
        </Button>
      </form>
    </Card>
  );
}
