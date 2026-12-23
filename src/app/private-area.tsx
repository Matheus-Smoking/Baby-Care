import { Baby, Users } from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { Navigate, Route, Routes, useMatch } from 'react-router';
import type { AuthUser } from '@/data/auth';
import { hasPendingWrites, observePendingWrites, openDatabase } from '@/data/database';
import {
  addChild,
  createFamily,
  isEmailAllowed,
  observePhoto,
  observeChildren,
  observeFamily,
  observeProfile,
  removePhoto,
  savePhoto,
  selectChild,
  updateChild,
  type Profile,
  type ProfileState,
} from '@/data/family-repository';
import { acceptInvite, deleteProfile, leaveFamily, readInvite } from '@/data/member-repository';
import { isDenied } from '@/data/observe';
import { eraseChild, eraseFamily, type Progress } from '@/data/erasure';
import type { Child } from '@/domain/family/child';
import { canEdit, memberName, type Family } from '@/domain/family/family';
import { isExpired } from '@/domain/family/invite';
import { NotAllowedScreen } from '@/features/auth/not-allowed-screen';
import { ChildAvatar } from '@/features/child/child-avatar';
import { ChildScreen, NewChildScreen } from '@/features/child/child-screen';
import { OnboardingScreen } from '@/features/child/onboarding-screen';
import { AcceptInviteScreen } from '@/features/family/accept-invite-screen';
import { SettingsScreen } from '@/features/settings/settings-screen';
import { Button } from '@/ui/button';
import { TypedConfirmDialog } from '@/ui/dialog';
import { EmptyState, ErrorState, Skeleton } from '@/ui/states';
import { SyncStatus, type SyncState } from '@/ui/sync-status';
import { DataPage } from './data-page';
import { ErasureProvider, useErasure } from './erasure';
import { FamilyPage } from './family-page';
import { HomeArea, useRecords } from './home-area';
import { InstallCard } from './install';
import { Shell } from './layout';
import { accountSteps, leave, startOver } from './leave';
import { Reminders } from './reminders';
import { SleepPage, SleepSettingsPage } from './sleep-page';
import { ThemePicker } from './theme-picker';
import { deviceTimeZone, useMinute, useToday } from './use-now';
import { useObserved, type Subscribe } from './use-observed';
import { useOnline } from './use-online';
import { useSave } from './use-save';

// Telas de consulta, fora do pacote inicial.
const HistoryPage = lazy(() => import('./history-page'));
const ReportsPage = lazy(() => import('./reports-page'));
const GrowthPage = lazy(() => import('./growth-page'));
const MilestonesPage = lazy(() => import('./milestones-page'));
const FoodsPage = lazy(() => import('./foods-page'));
const HealthPage = lazy(() => import('./health-page'));
const ShortcutsPage = lazy(() => import('./shortcuts-page'));
const VisitPage = lazy(() => import('./visit-page'));
const InsightsPage = lazy(() => import('./insights-page'));
const RoutinePage = lazy(() => import('./routine-page'));
const SleepPlanPage = lazy(() => import('./sleep-plan-page'));
const GuidesPage = lazy(() => import('./guides-page'));
const SoundsPage = lazy(() => import('./sounds-page'));
const RemindersPage = lazy(() => import('./reminders-page'));
const ContractionsPage = lazy(() => import('./contractions-page'));
const childPages = [
  { path: 'ajustes/atalhos', Page: ShortcutsPage },
  { path: 'ajustes/lembretes', Page: RemindersPage },
  { path: 'historico', Page: HistoryPage },
  { path: 'relatorios', Page: ReportsPage },
  { path: 'crescimento', Page: GrowthPage },
  { path: 'marcos', Page: MilestonesPage },
  { path: 'alimentos', Page: FoodsPage },
  { path: 'saude', Page: HealthPage },
  { path: 'consulta', Page: VisitPage },
  { path: 'descobertas', Page: InsightsPage },
  { path: 'rotina', Page: RoutinePage },
  { path: 'plano', Page: SleepPlanPage },
  { path: 'guias', Page: GuidesPage },
  { path: 'sons', Page: SoundsPage },
  { path: 'contracoes', Page: ContractionsPage },
];

/** Transforma uma promessa em observador, para reaproveitar carregamento, erro e repetição. */
const once =
  <T,>(run: () => Promise<T>) =>
  (next: (value: T) => void, fail: (error: Error) => void) => {
    let active = true;
    run().then(
      (value) => active && next(value),
      (error: unknown) => active && fail(error instanceof Error ? error : new Error(String(error))),
    );
    return () => {
      active = false;
    };
  };

function useSyncState(): SyncState {
  const online = useOnline();
  const pending = useSyncExternalStore(observePendingWrites, hasPendingWrites);
  if (online) return pending ? 'pending' : 'synced';
  return pending ? 'offline-pending' : 'offline';
}

function LoadError({ retry }: { retry: () => void }) {
  return (
    <ErrorState title="Não foi possível carregar seus dados" onRetry={retry}>
      Confira a internet. Se continuar, saia e entre de novo.
    </ErrorState>
  );
}

export default function PrivateArea({ user }: { user: AuthUser }) {
  const opening = useMemo(() => once(() => openDatabase(user.uid)), [user.uid]);
  const opened = useObserved(opening);
  if (opened.status === 'loading') return <Skeleton label="Abrindo seus registros" />;
  if (opened.status === 'error') return <LoadError retry={opened.retry} />;
  return (
    <ErasureProvider>
      <Account user={user} />
    </ErasureProvider>
  );
}

function Account({ user }: { user: AuthUser }) {
  const invite = useMatch(INVITE_ROUTE)?.params;
  const state = useObserved(
    useCallback<Subscribe<ProfileState>>(
      (next, fail) => observeProfile(user.uid, next, fail),
      [user.uid],
    ),
  );
  if (state.status === 'loading') return <Skeleton label="Abrindo seus registros" />;
  if (state.status === 'error') return <LoadError retry={state.retry} />;
  switch (state.value.kind) {
    case 'unknown-offline':
      return (
        <ErrorState title="Conecte-se para continuar" onRetry={() => window.location.reload()}>
          Este aparelho ainda não tem uma cópia dos seus registros. É preciso internet na primeira
          vez.
        </ErrorState>
      );
    case 'missing':
    case 'creating':
      return invite?.familyId && invite.inviteId ? (
        <Invited
          user={user}
          familyId={invite.familyId}
          inviteId={invite.inviteId}
          joining={state.value.kind === 'creating'}
        />
      ) : (
        <NewAccount user={user} creating={state.value.kind === 'creating'} />
      );
    case 'ready':
      return <FamilyArea user={user} profile={state.value.profile} />;
  }
}

const INVITE_ROUTE = '/convite/:familyId/:inviteId';

interface InvitedProps {
  user: AuthUser;
  familyId: string;
  inviteId: string;
  joining: boolean;
}

function Invited({ user, familyId, inviteId, joining }: InvitedProps) {
  const save = useSave();
  const online = useOnline();
  const now = useMinute();
  const invite = useObserved(
    useMemo(() => once(() => readInvite(familyId, inviteId)), [familyId, inviteId]),
  );
  if (invite.status === 'loading') return <Skeleton label="Abrindo o convite" />;
  if (invite.status === 'error') return <LoadError retry={invite.retry} />;
  return (
    <AcceptInviteScreen
      invite={invite.value && !isExpired(invite.value, now) ? invite.value : null}
      email={user.email}
      suggestedName={user.name.split(' ')[0] ?? ''}
      online={online}
      busy={joining}
      onAccept={(name) => {
        if (!invite.value) return;
        save(acceptInvite(user.uid, familyId, invite.value, name), {
          refused: 'O convite não vale mais. Peça um novo a quem convidou.',
        });
      }}
      onRetry={() => window.location.reload()}
      onOtherAccount={() => void leave()}
    />
  );
}

/** Conta sem família: precisa poder ir embora sem deixar dados. */
function AccountFooter({ user }: { user: AuthUser }) {
  const erase = useErasure();
  const [erasing, setErasing] = useState(false);
  return (
    <footer className="mx-auto mt-8 flex max-w-md flex-col gap-2 border-t border-line pt-4">
      <Button variant="ghost" onClick={() => void leave()}>
        Sair
      </Button>
      <Button variant="ghost" className="text-danger" onClick={() => setErasing(true)}>
        Excluir minha conta
      </Button>
      <TypedConfirmDialog
        open={erasing}
        onOpenChange={setErasing}
        title="Excluir sua conta?"
        description="Apaga o seu acesso ao Baby Care. Sua conta Google não muda. O Google vai pedir para você confirmar."
        confirmLabel="Excluir para sempre"
        onConfirm={() =>
          erase({ title: 'Excluindo sua conta', identity: true, steps: accountSteps(user.email) })
        }
      />
    </footer>
  );
}

function NewAccount({ user, creating }: { user: AuthUser; creating: boolean }) {
  const save = useSave();
  const online = useOnline();
  const timeZone = deviceTimeZone();
  const today = useToday(timeZone);
  const allowed = useObserved(useMemo(() => once(() => isEmailAllowed(user.email)), [user.email]));
  if (allowed.status === 'loading') return <Skeleton label="Verificando seu acesso" />;
  if (allowed.status === 'error') return <LoadError retry={allowed.retry} />;
  if (!allowed.value) {
    return (
      <>
        <NotAllowedScreen
          email={user.email}
          onRetry={() => window.location.reload()}
          onSignOut={() => void leave()}
        />
        <AccountFooter user={user} />
      </>
    );
  }
  return (
    <>
      <OnboardingScreen
        today={today}
        online={online}
        busy={creating}
        onSubmit={(details) => save(createFamily(user.uid, user.name, details, timeZone))}
      />
      {!creating && <AccountFooter user={user} />}
    </>
  );
}

/** Removido por quem é responsável, ou a família foi apagada em outro aparelho. */
function NoLongerMember({ user, retry }: { user: AuthUser; retry: () => void }) {
  const erase = useErasure();
  return (
    <EmptyState
      icon={<Users size={32} />}
      title="Você não tem mais acesso a esta família"
      action={
        <div className="flex flex-col gap-2">
          <Button
            onClick={() =>
              erase({
                title: 'Limpando este aparelho',
                identity: false,
                steps: [() => deleteProfile(user.uid), () => startOver()],
              })
            }
          >
            Limpar este aparelho e continuar
          </Button>
          <Button variant="secondary" onClick={retry}>
            Verificar de novo
          </Button>
        </div>
      }
    >
      Alguém removeu você ou apagou a família. Continuar apaga a cópia dos registros guardada aqui.
    </EmptyState>
  );
}

function DeletingFamily({ user, family }: { user: AuthUser; family: Family }) {
  const erase = useErasure();
  const isOwner = family.ownerId === user.uid;
  const exit = (progress: Progress) =>
    isOwner ? eraseFamily(user.uid, family.id, progress) : leaveFamily(family.id, user.uid);
  return (
    <EmptyState
      icon={<Users size={32} />}
      title="Esta família está sendo apagada"
      action={
        <div className="flex flex-col gap-2">
          <Button
            onClick={() =>
              erase({
                title: isOwner ? 'Apagando a família' : 'Saindo da família',
                identity: false,
                steps: [exit, () => startOver('#/')],
              })
            }
          >
            {isOwner ? 'Continuar apagando' : 'Sair da família'}
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              erase({
                title: 'Excluindo sua conta',
                identity: true,
                steps: [exit, ...accountSteps(user.email)],
              })
            }
          >
            {isOwner ? 'Apagar e excluir minha conta' : 'Sair e excluir minha conta'}
          </Button>
        </div>
      }
    >
      {isOwner
        ? 'A exclusão começou e não terminou. Continue para apagar o que falta.'
        : 'Quem é responsável pediu a exclusão. Não dá mais para registrar nada.'}
    </EmptyState>
  );
}

function FamilyArea({ user, profile }: { user: AuthUser; profile: Profile }) {
  const { activeFamilyId, activeChildId } = profile;
  const save = useSave();
  const sync = useSyncState();
  const family = useObserved(
    useCallback<Subscribe<Family>>(
      (next, fail) => observeFamily(activeFamilyId, next, fail),
      [activeFamilyId],
    ),
  );
  const children = useObserved(
    useCallback<Subscribe<Child[] | null>>(
      (next, fail) => observeChildren(activeFamilyId, next, fail),
      [activeFamilyId],
    ),
  );
  const timeZone = family.status === 'ready' ? family.value.timeZone : deviceTimeZone();
  const today = useToday(timeZone);
  const everyone = children.status === 'ready' ? children.value : null;
  const siblings = useMemo(() => everyone?.filter(({ deleting }) => !deleting) ?? [], [everyone]);
  const child = siblings.find(({ id }) => id === activeChildId) ?? siblings[0];
  const childId = child?.id ?? activeChildId;
  const photo = useObserved(
    useCallback<Subscribe<string | null>>(
      (next, fail) => observePhoto(activeFamilyId, childId, 'avatar', next, fail),
      [activeFamilyId, childId],
    ),
  );
  const records = useRecords(activeFamilyId, childId, timeZone, today);

  useEffect(() => {
    document.title = sync === 'offline-pending' ? 'Baby Care (alterações a enviar)' : 'Baby Care';
  }, [sync]);

  if (family.status === 'error') {
    return isDenied(family.error) ? (
      <NoLongerMember user={user} retry={family.retry} />
    ) : (
      <LoadError retry={family.retry} />
    );
  }
  if (family.status === 'ready' && family.value.deleting)
    return <DeletingFamily user={user} family={family.value} />;
  if (children.status === 'error') return <LoadError retry={children.retry} />;
  if (family.status === 'loading' || !everyone) return <Skeleton label="Abrindo seus registros" />;

  const { uid } = user;
  const editable = canEdit(family.value.members[uid]);
  const interrupted = family.value.ownerId === uid ? everyone.find((c) => c.deleting) : undefined;
  const newChild = (first: boolean) => (
    <NewChildScreen
      first={first}
      today={today}
      onSubmit={(details) =>
        save(addChild(uid, activeFamilyId, details), { message: 'Criança adicionada' })
      }
    />
  );
  const noChild = editable ? (
    newChild(true)
  ) : (
    <EmptyState icon={<Baby size={32} />} title="Nenhuma criança cadastrada">
      Quando a família cadastrar uma, ela aparece aqui.
    </EmptyState>
  );
  const image = photo.status === 'ready' ? photo.value : null;
  const authorOf =
    Object.keys(family.value.members).length > 1
      ? (id: string) => memberName(family.value, id)
      : null;
  const scope = { uid, familyId: activeFamilyId, childId, timeZone };
  return (
    <Shell
      notice={
        interrupted ? (
          <InterruptedErasure uid={uid} familyId={activeFamilyId} child={interrupted} />
        ) : sync === 'synced' || sync === 'pending' ? null : (
          <SyncStatus state={sync} />
        )
      }
    >
      {child && <Reminders key={childId} {...{ records, child, today, timeZone }} />}
      <Routes>
        <Route
          path="bebe"
          element={
            child ? (
              <ChildScreen
                child={child}
                siblings={siblings}
                photo={image}
                today={today}
                editable={editable}
                onSelect={(id) => save(selectChild(uid, id))}
                onSave={(details) =>
                  save(updateChild(uid, activeFamilyId, child.id, details), {
                    message: 'Perfil salvo',
                  })
                }
                onPhoto={(dataUrl) =>
                  save(
                    dataUrl
                      ? savePhoto(uid, activeFamilyId, child.id, 'avatar', dataUrl)
                      : removePhoto(activeFamilyId, child.id, 'avatar'),
                    { message: dataUrl ? 'Foto salva' : 'Foto removida' },
                  )
                }
              />
            ) : (
              noChild
            )
          }
        />
        <Route
          path="bebe/novo"
          element={editable ? newChild(false) : <Navigate to="/bebe" replace />}
        />
        {childPages.map(({ path, Page }) => (
          <Route
            key={path}
            path={`${path}/*`}
            element={
              child ? (
                <Suspense fallback={<Skeleton label="Abrindo" />}>
                  <Page key={childId} {...{ scope, child, today, editable, records, authorOf }} />
                </Suspense>
              ) : (
                noChild
              )
            }
          />
        ))}
        <Route
          path="sono"
          element={child ? <SleepPage {...{ child, today, timeZone, records }} /> : noChild}
        />
        <Route
          path="ajustes/sono"
          element={
            child ? (
              <SleepSettingsPage
                scope={{ uid, familyId: activeFamilyId }}
                {...{ child, today, editable }}
              />
            ) : (
              noChild
            )
          }
        />
        <Route
          path="ajustes/familia"
          element={<FamilyPage user={user} family={family.value} childId={childId} />}
        />
        <Route
          path="ajustes/dados"
          element={<DataPage user={user} family={family.value} siblings={siblings} child={child} />}
        />
        <Route path={INVITE_ROUTE} element={<AlreadyInFamily familyId={activeFamilyId} />} />
        <Route
          path="ajustes"
          element={
            <SettingsScreen
              name={user.name}
              email={user.email}
              hasPending={sync !== 'synced' && sync !== 'offline'}
              onSignOut={() => void leave()}
              themePicker={<ThemePicker />}
              install={<InstallCard />}
              syncStatus={<SyncStatus state={sync} />}
              version={`${__APP_VERSION__} (${__APP_COMMIT__})`}
            />
          }
        />
        <Route
          path="*"
          element={
            child ? (
              <HomeArea
                key={child.id}
                scope={scope}
                child={child}
                today={today}
                avatar={<ChildAvatar name={child.name} photo={image} />}
                editable={editable}
                records={records}
                authorOf={authorOf}
              />
            ) : (
              noChild
            )
          }
        />
      </Routes>
    </Shell>
  );
}

function AlreadyInFamily({ familyId }: { familyId: string }) {
  const target = useMatch(INVITE_ROUTE)?.params.familyId;
  if (target === familyId) return <Navigate to="/" replace />;
  return (
    <EmptyState icon={<Users size={32} />} title="Você já participa de uma família">
      Cada conta participa de uma só. Para aceitar este convite, saia da atual ou apague-a em
      Ajustes, ou entre com outra conta Google.
    </EmptyState>
  );
}

function InterruptedErasure(props: { uid: string; familyId: string; child: Child }) {
  const { uid, familyId, child } = props;
  const erase = useErasure();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p>A exclusão de {child.name} não terminou.</p>
      <Button
        variant="ghost"
        onClick={() =>
          erase({
            title: `Apagando ${child.name}`,
            identity: false,
            steps: [(progress) => eraseChild(uid, familyId, child.id, progress)],
            done: 'Criança e registros apagados',
          })
        }
      >
        Continuar
      </Button>
    </div>
  );
}
