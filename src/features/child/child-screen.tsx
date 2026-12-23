import {
  BookOpen,
  CalendarClock,
  Camera,
  ChartColumn,
  HeartPulse,
  Lightbulb,
  ListChecks,
  Plus,
  Printer,
  Ruler,
  Sparkles,
  Utensils,
  Volume2,
  Waves,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Child, ChildDetails } from '@/domain/family/child';
import type { CivilDate } from '@/domain/time/civil-date';
import { Button } from '@/ui/button';
import { Card } from '@/ui/card';
import { ConfirmDialog } from '@/ui/dialog';
import { SegmentedControl } from '@/ui/segmented-control';
import { NavList } from '@/ui/nav-list';
import { toAvatar } from '@/ui/resize-image';
import { useToast } from '@/ui/toast';
import { ChildAvatar } from './child-avatar';
import { ChildForm } from './child-form';

const pages = [
  { to: '/relatorios', label: 'Relatórios', Icon: ChartColumn },
  { to: '/crescimento', label: 'Crescimento', Icon: Ruler },
  { to: '/marcos', label: 'Marcos e conquistas', Icon: Sparkles },
  { to: '/alimentos', label: 'Alimentos', Icon: Utensils },
  { to: '/saude', label: 'Saúde', Icon: HeartPulse },
  { to: '/descobertas', label: 'Descobertas', Icon: Lightbulb },
  { to: '/consulta', label: 'Relatório para consulta', Icon: Printer },
];
const tools = [
  { to: '/rotina', label: 'Rotina do dia', Icon: CalendarClock },
  { to: '/plano', label: 'Plano de sono', Icon: ListChecks },
  { to: '/sons', label: 'Sons para dormir', Icon: Volume2 },
  { to: '/guias', label: 'Guias', Icon: BookOpen },
  { to: '/contracoes', label: 'Contrações', Icon: Waves },
];

interface ChildScreenProps {
  child: Child;
  siblings: Child[];
  photo: string | null;
  today: CivilDate;
  editable: boolean;
  onSelect: (childId: string) => void;
  onSave: (details: ChildDetails) => void;
  onPhoto: (dataUrl: string | null) => void;
}

export function ChildScreen(props: ChildScreenProps) {
  const { child, siblings, photo, today, editable, onSelect, onSave, onPhoto } = props;
  const toast = useToast();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [removing, setRemoving] = useState(false);

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      onPhoto(await toAvatar(file));
    } catch {
      toast({ message: 'Não foi possível usar esta imagem. Tente uma foto JPG ou PNG.' });
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Perfil de {child.name}</h1>
      {siblings.length > 1 && (
        <SegmentedControl
          label="Criança"
          options={siblings.map(({ id, name }) => ({ value: id, label: name }))}
          value={child.id}
          onChange={onSelect}
        />
      )}
      <NavList label="Acompanhamento" links={pages} />
      <section aria-label="Ferramentas" className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Ferramentas</h2>
        <NavList label="Ferramentas" links={tools} />
      </section>
      {editable ? (
        <>
          <Card className="flex flex-wrap items-center gap-4">
            <ChildAvatar name={child.name} photo={photo} />
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              aria-label="Foto da criança"
              onChange={(event) => {
                void choosePhoto(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              <Camera aria-hidden size={20} />
              {photo ? 'Trocar foto' : 'Adicionar foto'}
            </Button>
            {photo && (
              <Button variant="ghost" onClick={() => setRemoving(true)}>
                Remover
              </Button>
            )}
          </Card>
          <Card>
            <ChildForm
              key={child.id}
              child={child}
              today={today}
              submitLabel="Salvar"
              onSubmit={onSave}
            />
          </Card>
          <Button variant="secondary" onClick={() => void navigate('/bebe/novo')}>
            <Plus aria-hidden size={20} />
            Adicionar outra criança
          </Button>
          <ConfirmDialog
            open={removing}
            onOpenChange={setRemoving}
            title="Remover a foto?"
            description="A foto será apagada para toda a família."
            confirmLabel="Remover"
            onConfirm={() => onPhoto(null)}
          />
        </>
      ) : (
        <p className="text-muted">Seu acesso é só para acompanhar.</p>
      )}
    </div>
  );
}

interface NewChildScreenProps {
  /** Sem nenhuma criança não há para onde voltar. */
  first?: boolean;
  today: CivilDate;
  onSubmit: (details: ChildDetails) => void;
}

export function NewChildScreen({ first, today, onSubmit }: NewChildScreenProps) {
  const navigate = useNavigate();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Nova criança</h1>
      <Card>
        <ChildForm
          today={today}
          submitLabel="Adicionar"
          onSubmit={(details) => {
            onSubmit(details);
            void navigate('/');
          }}
        />
      </Card>
      {!first && (
        <Button variant="ghost" onClick={() => void navigate('/bebe')}>
          Cancelar
        </Button>
      )}
    </div>
  );
}
