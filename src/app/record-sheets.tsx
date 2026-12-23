import { useCallback, useState, type ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import { observeRecordPhoto } from '@/data/family-repository';
import { observeType, type Place, type Timers } from '@/data/record-repository';
import { typeLabels } from '@/domain/events/describe';
import { isType, type BabyEvent, type EventType, type PlainTimer } from '@/domain/events/event';
import type { Child } from '@/domain/family/child';
import { foodHistory } from '@/domain/feeding/foods';
import { finishNursing, suggestedSide } from '@/domain/feeding/nursing';
import { parseQuick, type QuickResult } from '@/domain/quick/parse';
import type { NightPeriod } from '@/domain/sleep/settings';
import { finishSleep, runningSleep } from '@/domain/sleep/sleep';
import { StartPlainTimer } from '@/features/care/plain-timer';
import { PottyForm } from '@/features/care/potty-form';
import { PumpingForm } from '@/features/care/pumping-form';
import { ActivityForm, PlainForm } from '@/features/care/timed-form';
import { DiaperForm, QuickDiaper } from '@/features/diapers/diaper-form';
import { BottleForm } from '@/features/feeding/bottle-form';
import { NursingForm } from '@/features/feeding/nursing-form';
import { SolidsForm } from '@/features/feeding/solids-form';
import { StartNursing } from '@/features/feeding/start-nursing';
import { MeasurementForm } from '@/features/growth/measurement-form';
import { MedicineForm } from '@/features/health/medicine-form';
import { TemperatureForm } from '@/features/health/temperature-form';
import { QuickSheet } from '@/features/quick/quick-sheet';
import { SleepForm, SleepTimerForm } from '@/features/sleep/sleep-form';
import { Sheet } from '@/ui/dialog';
import { DraftNotice } from '@/ui/form-sheet';
import { Skeleton } from '@/ui/states';
import type { RecordActions } from './record-actions';
import { useFirst } from './use-first';
import { useObserved, type Subscribe } from './use-observed';

export interface SheetProps {
  /** Página por trás do painel, para onde ele volta quando aberto direto pelo endereço. */
  home: string;
  place: Place;
  child: Child;
  night: NightPeriod;
  actions: RecordActions;
  events: readonly BabyEvent[];
  timers: Timers;
  timeZone: string;
  birthAt: number;
  authorOf: ((uid: string) => string) | null;
}

/** Fecha o painel voltando na história; aberto direto pelo endereço, vai à página dele. */
export function useClose(home: string) {
  const navigate = useNavigate();
  return useCallback(() => {
    const { idx } = (window.history.state ?? {}) as { idx?: number };
    void (idx ? navigate(-1) : navigate(home, { replace: true }));
  }, [navigate, home]);
}

/** Todos os registros de um tipo pouco frequente. */
export const useType = <T extends EventType>({ familyId, childId }: Place, type: T) =>
  useObserved(
    useCallback<Subscribe<{ events: BabyEvent<T>[]; unreadable: number }>>(
      (next, fail) => observeType({ familyId, childId }, type, next, fail),
      [familyId, childId, type],
    ),
  );

export const usePhoto = ({ familyId, childId }: Place, name: string) =>
  useObserved(
    useCallback<Subscribe<string | null>>(
      (next, fail) => observeRecordPhoto(familyId, childId, name, next, fail),
      [familyId, childId, name],
    ),
  );

/** `null` em família de uma pessoa só: ali o autor é sempre quem lê. */
export const authorName = (authorOf: SheetProps['authorOf']) => authorOf ?? (() => 'você');

/** Painéis de criar e editar, iguais em qualquer página que mostre registros. */
export function RecordSheets({ editable, ...sheets }: SheetProps & { editable: boolean }) {
  const guard = (sheet: ReactNode) => (editable ? sheet : <Navigate to={sheets.home} replace />);
  return (
    <Routes>
      <Route path="novo/:form" element={guard(<NewRecord {...sheets} />)} />
      <Route path="registro/:id" element={guard(<EditRecord {...sheets} />)} />
      <Route path="*" element={null} />
    </Routes>
  );
}

/** Sonos com que um novo registro pode coincidir, inclusive o que está em andamento. */
function sleepsOf(events: readonly BabyEvent[], { sleep }: Timers): BabyEvent<'sleep'>[] {
  const recorded = events.filter(isType('sleep'));
  if (!sleep) return recorded;
  const { startAt, endAt } = runningSleep(sleep, Date.now());
  const { eventId: id, createdBy, createdAt } = sleep;
  const data = { kind: sleep.data.kind, kindSource: sleep.data.kindSource, wakings: {} };
  return [
    ...recorded,
    { type: 'sleep', id, createdBy, createdAt, note: null, startAt, endAt, data },
  ];
}

interface TypedSheet<T extends EventType> extends SheetProps {
  initial: BabyEvent<T> | null;
}

/** O que os formulários têm em comum, para criar ou editar. */
function useCommon<T extends EventType>({
  actions,
  timeZone,
  birthAt,
  home,
  initial,
}: TypedSheet<T>) {
  const onClose = useClose(home);
  return {
    initial,
    timeZone,
    birthAt,
    onClose,
    onSave: (record: Parameters<RecordActions['add']>[0]) =>
      initial ? actions.update(initial, record) : actions.add(record),
    onDelete: initial ? () => actions.remove(initial) : undefined,
  };
}

function MeasurementSheet(props: TypedSheet<'measurement'>) {
  const others = useType(props.place, 'measurement');
  const common = useCommon(props);
  return (
    <MeasurementForm {...common} others={others.status === 'ready' ? others.value.events : []} />
  );
}

function TemperatureSheet(props: TypedSheet<'temperature'>) {
  const common = useCommon(props);
  return <TemperatureForm {...common} birthDate={props.child.birthDate} />;
}

function MedicineSheet(props: TypedSheet<'medicine'>) {
  const all = useType(props.place, 'medicine');
  const common = useCommon(props);
  return (
    <MedicineForm
      {...common}
      medicines={all.status === 'ready' && all.value.unreadable === 0 ? all.value.events : null}
      authorOf={authorName(props.authorOf)}
    />
  );
}

function SolidsSheet(props: TypedSheet<'solids'>) {
  const { initial, actions, place } = props;
  const meals = useType(place, 'solids');
  const { onSave: _save, onDelete: _delete, ...common } = useCommon(props);
  const form = (photo: string | null) => (
    <SolidsForm
      {...common}
      photo={photo}
      known={
        meals.status === 'ready' ? foodHistory(meals.value.events).map(({ name }) => name) : []
      }
      birthDate={props.child.birthDate}
      onSave={(record, chosen) =>
        initial
          ? actions.updateMeal(initial, record, photoChange(photo, chosen))
          : actions.addMeal(record, chosen)
      }
      onDelete={initial ? () => actions.removeMeal(initial, photo) : undefined}
    />
  );
  return initial?.data.photo ? (
    <WithPhoto place={place} name={`e-${initial.id}`} onClose={common.onClose}>
      {form}
    </WithPhoto>
  ) : (
    form(null)
  );
}

interface WithPhotoProps {
  place: Place;
  name: string;
  onClose: () => void;
  children: (photo: string | null) => ReactNode;
}

/** `undefined` quando a pessoa não mexeu na foto. */
export const photoChange = (before: string | null, after: string | null) =>
  after === before ? undefined : after;

/** Só abre o formulário com a foto em mãos: salvar sem ela a apagaria. */
export function WithPhoto({ place, name, onClose, children }: WithPhotoProps) {
  const photo = usePhoto(place, name);
  if (photo.status === 'ready') return children(photo.value);
  return (
    <Sheet
      open
      onOpenChange={onClose}
      title={photo.status === 'error' ? 'Não foi possível abrir a foto' : 'Abrindo a foto'}
      {...(photo.status === 'error' ? { description: 'Confira a internet e tente de novo.' } : {})}
    >
      {photo.status === 'loading' && <Skeleton label="Abrindo a foto" />}
    </Sheet>
  );
}

function NewRecord(props: SheetProps) {
  const { actions, night, events, timers, home } = props;
  const { form } = useParams();
  const navigate = useNavigate();
  const { initial: _none, onDelete: _delete, ...base } = useCommon({ ...props, initial: null });
  const { onClose } = base;
  const swap = (path: string) => () =>
    void navigate(path, { replace: true, preventScrollReset: true });
  const suggested = suggestedSide(events.find(isType('nursing'))?.data.segments);
  const common = { ...base, initial: null };
  const sheet = { ...props, initial: null };
  switch (form) {
    case 'texto':
      return <QuickRecord {...props} />;
    case 'sono':
      return (
        <SleepForm
          {...common}
          night={night}
          title="Registrar sono"
          others={sleepsOf(events, timers)}
        />
      );
    case 'peito':
      return (
        <StartNursing
          suggested={suggested}
          onStart={(side) => {
            if (!timers.nursing) actions.startNursing(side);
            onClose();
          }}
          onManual={swap('/novo/mamada')}
          onClose={onClose}
        />
      );
    case 'mamada':
      return <NursingForm {...common} title="Registrar mamada" suggested={suggested} />;
    case 'mamadeira':
      return <BottleForm {...common} events={events} last={events.find(isType('bottle'))} />;
    case 'fralda':
      return <QuickDiaper onSave={actions.add} onDetails={swap('/novo/troca')} onClose={onClose} />;
    case 'troca':
      return <DiaperForm {...common} />;
    case 'refeicao':
      return <SolidsSheet {...sheet} />;
    case 'temperatura':
      return <TemperatureSheet {...sheet} />;
    case 'remedio':
      return <MedicineSheet {...sheet} />;
    case 'medidas':
      return <MeasurementSheet {...sheet} />;
    case 'ordenha':
    case 'brucos': {
      const kind = form === 'ordenha' ? 'pumping' : 'tummyTime';
      return (
        <StartPlainTimer
          kind={kind}
          onStart={() => {
            if (!timers[kind]) actions.startPlain(kind);
            onClose();
          }}
          onManual={swap(`/novo/${form}-passada`)}
          onClose={onClose}
        />
      );
    }
    case 'ordenha-passada':
      return <PumpingForm {...common} title="Registrar ordenha" />;
    case 'brucos-passada':
      return <PlainForm {...common} type="tummyTime" title="Registrar bruços" />;
    case 'contracao':
      return <PlainForm {...common} type="contraction" title="Registrar contração" />;
    case 'atividade':
      return (
        <ActivityForm
          {...common}
          title="Atividade"
          custom={props.child.careSettings?.activities ?? []}
        />
      );
    case 'penico':
      return <PottyForm {...common} />;
    default:
      return <Navigate to={home} replace />;
  }
}

/** O texto vira um rascunho no formulário do próprio registro, com todas as conferências dele. */
function QuickRecord(props: SheetProps) {
  const { actions, events, timeZone, child, home } = props;
  const onClose = useClose(home);
  const [draft, setDraft] = useState<Extract<QuickResult, { ok: true }> | null>(null);
  if (!draft) {
    const context = {
      timeZone,
      lastMilk: events.find(isType('bottle'))?.data.milk ?? null,
      activities: child.careSettings?.activities ?? [],
    };
    return (
      <QuickSheet
        parse={(text) =>
          parseQuick(text, { ...context, now: Date.now() }, ({ startAt, endAt, night }) => ({
            type: 'sleep',
            startAt,
            endAt,
            note: null,
            data: {
              kind: night ? 'night' : 'nap',
              kindSource: night ? 'user' : 'auto',
              wakings: {},
            },
          }))
        }
        onUnderstood={setDraft}
        onClose={onClose}
      />
    );
  }
  const { record, assumed, ignored } = draft;
  const event = { ...record, id: 'rascunho', createdBy: '', createdAt: 0 } as BabyEvent;
  // Os formulários acham que estão editando; aqui, salvar cria.
  const creating: RecordActions = {
    ...actions,
    update: (_event, changed) => actions.add(changed),
    updateMeal: (_event, changed, photo) => actions.addMeal(changed, photo ?? null),
  };
  return (
    <DraftNotice
      value={
        <>
          <p>
            Entendi como <strong>{typeLabels[record.type].toLowerCase()}</strong>.
          </p>
          {assumed.length > 0 && <p>Completei com: {assumed.join(', ')}.</p>}
          {ignored.length > 0 && <p>Não usei: {ignored.join(', ')}.</p>}
        </>
      }
    >
      <EditForm {...props} actions={creating} event={event} />
    </DraftNotice>
  );
}

function EditRecord(props: SheetProps) {
  const { night, events, timers, home } = props;
  const { id } = useParams();
  const onClose = useClose(home);
  const event = useFirst(() => events.find((e) => e.id === id));
  if (!event) {
    return (
      <Sheet
        open
        onOpenChange={onClose}
        title="Registro não encontrado"
        description="Ele pode ter sido excluído ou ser de outra data. Procure no Histórico."
      >
        {null}
      </Sheet>
    );
  }
  return <EditForm {...props} night={night} event={event} timers={timers} />;
}

function EditForm({ event, ...props }: SheetProps & { event: BabyEvent }) {
  const { night, events, timers } = props;
  const { initial: _event, ...common } = useCommon({ ...props, initial: event });
  switch (event.type) {
    case 'sleep':
      return (
        <SleepForm
          {...common}
          night={night}
          title="Editar sono"
          initial={event}
          id={event.id}
          others={sleepsOf(events, timers)}
        />
      );
    case 'nursing':
      return <NursingForm {...common} title="Editar mamada" initial={event} suggested={null} />;
    case 'bottle':
      return <BottleForm {...common} initial={event} last={undefined} events={events} />;
    case 'diaper':
      return <DiaperForm {...common} initial={event} />;
    case 'solids':
      return <SolidsSheet {...props} initial={event} />;
    case 'temperature':
      return <TemperatureSheet {...props} initial={event} />;
    case 'medicine':
      return <MedicineSheet {...props} initial={event} />;
    case 'measurement':
      return <MeasurementSheet {...props} initial={event} />;
    case 'pumping':
      return <PumpingForm {...common} title="Editar ordenha" initial={event} />;
    case 'tummyTime':
      return <PlainForm {...common} type="tummyTime" title="Editar bruços" initial={event} />;
    case 'contraction':
      return <PlainForm {...common} type="contraction" title="Editar contração" initial={event} />;
    case 'activity':
      return (
        <ActivityForm
          {...common}
          title="Editar atividade"
          initial={event}
          custom={props.child.careSettings?.activities ?? []}
        />
      );
    case 'potty':
      return <PottyForm {...common} initial={event} />;
  }
}

export function AdjustSleep({ actions, timers, timeZone, birthAt, home }: SheetProps) {
  const onClose = useClose(home);
  const timer = useFirst(() => timers.sleep);
  if (!timer) return <Navigate to="/" replace />;
  const wakings = Object.values(timer.data.wakings).map((w) => w.startAt);
  return (
    <SleepTimerForm
      startAt={timer.startAt}
      kind={timer.data.kind}
      timeZone={timeZone}
      birthAt={birthAt}
      latestStart={Math.min(...wakings, Infinity)}
      onSave={(startAt, kind) => actions.adjustSleep(timers.sleep ?? timer, startAt, kind)}
      onClose={onClose}
    />
  );
}

/** Relógio adiantado de outro aparelho não pode gerar fim antes do início. */
export const plainEnd = ({ startAt }: PlainTimer) => Math.max(Date.now(), startAt + 1000);

const REVIEW = 'O cronômetro ficou ligado por bastante tempo. Confira os horários antes de salvar.';

export function ReviewTimer({
  actions,
  night,
  events,
  timers,
  timeZone,
  birthAt,
  home,
}: SheetProps) {
  const { kind } = useParams();
  const onClose = useClose(home);
  const { sleep, nursing, pumping, tummyTime, contraction } = timers;
  const plain = useFirst(() => {
    const timer =
      { ordenha: pumping, brucos: tummyTime, contracao: contraction }[kind ?? ''] ?? null;
    return timer && { timer, startAt: timer.startAt, endAt: plainEnd(timer) };
  });
  const first = useFirst(() =>
    kind === 'sono' && sleep
      ? { timer: sleep, result: finishSleep(sleep, Date.now(), timeZone, night) }
      : null,
  );
  const firstNursing = useFirst(() =>
    kind === 'peito' && nursing
      ? { timer: nursing, result: finishNursing(nursing.data.segments, Date.now()) }
      : null,
  );
  const common = { timeZone, birthAt, notice: REVIEW, deleteLabel: 'Descartar', onClose };
  if (first?.result) {
    const { timer, result } = first;
    return (
      <SleepForm
        {...common}
        night={night}
        title="Conferir sono"
        initial={{ type: 'sleep', note: null, ...result }}
        id={timer.eventId}
        others={sleepsOf(events, timers)}
        onSave={(record) => actions.finishSleep(timer, record)}
        onDelete={() => actions.discard('sleep', timer)}
      />
    );
  }
  if (firstNursing?.result) {
    const { timer, result } = firstNursing;
    return (
      <NursingForm
        {...common}
        title="Conferir mamada"
        initial={{ type: 'nursing', note: null, ...result }}
        suggested={null}
        onSave={(record) => actions.finishNursing(timer, record)}
        onDelete={() => actions.discard('nursing', timer)}
      />
    );
  }
  if (plain) {
    const { timer, startAt, endAt } = plain;
    const base = { timeZone, birthAt, deleteLabel: 'Descartar', onClose };
    return kind === 'ordenha' ? (
      <PumpingForm
        {...base}
        title="Quanto saiu?"
        initial={{ startAt, endAt }}
        onSave={(record) => actions.finishPlain(timer, record)}
        onDelete={() => actions.discard('pumping', timer)}
      />
    ) : (
      <PlainForm
        {...base}
        type={kind === 'brucos' ? 'tummyTime' : 'contraction'}
        title={kind === 'brucos' ? 'Conferir bruços' : 'Conferir contração'}
        initial={{ startAt, endAt, note: null }}
        onSave={(record) => actions.finishPlain(timer, record)}
        onDelete={() => actions.discard(kind === 'brucos' ? 'tummyTime' : 'contraction', timer)}
      />
    );
  }
  return <Navigate to="/" replace />;
}
