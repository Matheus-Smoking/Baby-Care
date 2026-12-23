import { Baby, Milk, Moon, NotebookPen, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button, IconButton } from '@/ui/button';
import { BarChart } from '@/ui/bar-chart';
import { Card, StatTile } from '@/ui/card';
import { ChartFrame } from '@/ui/chart-frame';
import { DayRing } from '@/ui/day-ring';
import { ConfirmDialog, Sheet } from '@/ui/dialog';
import { DateTimeField, TextField } from '@/ui/field';
import { SegmentedControl } from '@/ui/segmented-control';
import { EmptyState, ErrorState, Skeleton } from '@/ui/states';
import { Stepper } from '@/ui/stepper';
import { TimelineItem } from '@/ui/timeline-item';
import { Timer } from '@/ui/timer';
import { useToast } from '@/ui/toast';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const sides = [
  { value: 'left', label: 'Esquerdo' },
  { value: 'right', label: 'Direito' },
] as const;

const bars = [
  { key: 'a', label: 'Dia 1', value: 13, text: '13 h' },
  { key: 'b', label: 'Dia 2', value: null, text: 'Sem registro' },
  { key: 'c', label: 'Dia 3', value: 14.5, text: '14 h 30 min' },
];

/** Vitrine do design system. Os valores são exemplos e a página diz isso. */
export function ComponentsPage() {
  const toast = useToast();
  const [openedAt] = useState(() => Date.now());
  const [amount, setAmount] = useState(90);
  const [side, setSide] = useState<'left' | 'right'>('left');
  const [name, setName] = useState('');
  const [when, setWhen] = useState('');
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [example, setExample] = useState(true);

  return (
    <div className="flex flex-col gap-10">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Componentes</h1>
        <p className="mt-2 max-w-prose text-muted">
          Peças que formam o aplicativo. Os horários e quantidades desta página são exemplos, não
          registros.
        </p>
      </header>

      <Section title="Anel do dia">
        <Card>
          <DayRing
            label="Exemplo: sono das 20h às 6h e das 9h às 10h30. Estimativa de soneca das 13h às 14h."
            segments={[
              { start: 1200, end: 360, tone: 'sleep', kind: 'record' },
              { start: 540, end: 630, tone: 'sleep', kind: 'record' },
              { start: 780, end: 840, tone: 'sleep', kind: 'estimate' },
            ]}
          >
            <span className="text-sm text-muted">Nesta página há</span>
            <span className="text-3xl font-semibold">
              <Timer startAt={openedAt} label="Tempo nesta página" />
            </span>
          </DayRing>
          <p className="mt-4 text-center text-sm text-muted">
            Faixa cheia é registro. Pontilhado é estimativa.
          </p>
        </Card>
      </Section>

      <Section title="Gráfico">
        <ChartFrame
          title="Exemplo de horas de sono"
          coverage="Exemplo. Registros em 2 de 3 dias."
          columns={['Dia', 'Sono']}
          rows={bars.map(({ key, label, text }) => ({ key, cells: [label, text] }))}
        >
          <BarChart
            label="Exemplo de gráfico de barras com um dia sem registro."
            bars={bars}
            tone="sleep"
            top={16}
            format={(value) => `${value} h`}
          />
        </ChartFrame>
      </Section>

      <Section title="Linha do tempo e resumo">
        <Card>
          <ul className="divide-y divide-line">
            <TimelineItem
              icon={<Milk size={22} />}
              tone="feeding"
              title="Mamadeira"
              detail="Exemplo, 90 ml"
              time="10:40"
            />
            <TimelineItem
              icon={<Moon size={22} />}
              tone="sleep"
              title="Próxima soneca"
              detail="Exemplo"
              time="13:00"
              estimate
            />
          </ul>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <StatTile
            icon={<Moon size={18} />}
            tone="sleep"
            label="Sono"
            value="11h30"
            detail="Exemplo"
          />
          <StatTile
            icon={<Baby size={18} />}
            tone="diaper"
            label="Fraldas"
            value="6"
            detail="Exemplo"
          />
        </div>
      </Section>

      <Section title="Campos">
        <Card className="flex flex-col gap-5">
          <SegmentedControl label="Lado" options={sides} value={side} onChange={setSide} />
          <Stepper
            label="Quantidade"
            unit="ml"
            min={0}
            max={300}
            step={10}
            value={amount}
            onChange={setAmount}
          />
          <DateTimeField label="Início" value={when} onChange={setWhen} />
          <TextField
            label="Observação"
            hint="Até 20 caracteres"
            value={name}
            onChange={setName}
            error={name.length > 20 ? 'Use no máximo 20 caracteres.' : undefined}
          />
        </Card>
      </Section>

      <Section title="Ações e avisos">
        <Card className="flex flex-wrap gap-3">
          <Button onClick={() => setSheet(true)}>Abrir painel</Button>
          <Button variant="secondary" onClick={() => toast({ message: 'Aviso de exemplo' })}>
            Mostrar aviso
          </Button>
          <IconButton
            label="Excluir exemplo"
            icon={<Trash2 aria-hidden />}
            disabled={!example}
            onClick={() => setConfirm(true)}
          />
        </Card>
        <Sheet
          open={sheet}
          onOpenChange={setSheet}
          title="Painel"
          description="No celular sobe da parte de baixo. No computador fica no centro."
        >
          <Button className="w-full" onClick={() => setSheet(false)}>
            Entendi
          </Button>
        </Sheet>
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Excluir o exemplo?"
          description="O bloco de exemplo sai desta página. Você pode desfazer em seguida."
          confirmLabel="Excluir"
          onConfirm={() => {
            setExample(false);
            toast({
              message: 'Exemplo excluído',
              action: { label: 'Desfazer', onClick: () => setExample(true) },
            });
          }}
        />
      </Section>

      <Section title="Estados">
        <Card>
          {example ? (
            <p>Este é o bloco de exemplo. Exclua com o botão de lixeira acima.</p>
          ) : (
            <EmptyState icon={<NotebookPen size={32} />} title="Nada por aqui">
              Quando não há registros, a tela explica o próximo passo.
            </EmptyState>
          )}
        </Card>
        <Card>
          <Skeleton label="Exemplo de carregamento" />
        </Card>
        <Card>
          <ErrorState
            title="Exemplo de erro"
            onRetry={() => toast({ message: 'Nova tentativa de exemplo' })}
          >
            Diz o que aconteceu e o que fazer.
          </ErrorState>
        </Card>
      </Section>
    </div>
  );
}
