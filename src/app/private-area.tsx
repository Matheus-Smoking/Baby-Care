import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { Route, Routes } from 'react-router';
import { signOut, type AuthUser } from '@/data/auth';
import {
  clearLocalData,
  hasPendingWrites,
  observePendingWrites,
  openDatabase,
} from '@/data/database';
import {
  addChild,
  createFamily,
  isEmailAllowed,
  observeAvatar,
  observeChildren,
  observeFamily,
  observeProfile,
  removeAvatar,
  saveAvatar,
  selectChild,
  updateChild,
  type Profile,
  type ProfileState,
} from '@/data/family-repository';
import type { Child } from '@/domain/family/child';
import { canEdit, type Family } from '@/domain/family/family';
import { NotAllowedScreen } from '@/features/auth/not-allowed-screen';
import { ChildAvatar } from '@/features/child/child-avatar';
import { ChildScreen, NewChildScreen } from '@/features/child/child-screen';
import { OnboardingScreen } from '@/features/child/onboarding-screen';
import { HomeScreen } from '@/features/home/home-screen';
import { SettingsScreen } from '@/features/settings/settings-screen';
import { ErrorState, Skeleton } from '@/ui/states';
import { SyncStatus, type SyncState } from '@/ui/sync-status';
import { useToast } from '@/ui/toast';
import { NotFound } from './error-pages';
import { Shell } from './layout';
import { ThemePicker } from './theme-picker';
import { deviceTimeZone, useToday } from './use-now';
import { useObserved, type Subscribe } from './use-observed';
import { useOnline } from './use-online';

async function leave() {
  try {
    await clearLocalData();
  } catch {
    // Outra aba ainda usa a cópia local. Ela fica marcada e é apagada na próxima abertura.
  }
  await signOut();
}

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

/** Gravação recusada pelo servidor é desfeita na tela pelo Firestore; aqui avisamos o motivo. */
function useSave() {
  const toast = useToast();
  return useCallback(
    (write: Promise<void>, message?: string) => {
      if (message) toast({ message });
      write.catch(() =>
        toast({ message: 'O servidor recusou a alteração e ela foi desfeita. Tente de novo.' }),
      );
    },
    [toast],
  );
}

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
  return <Account user={user} />;
}

function Account({ user }: { user: AuthUser }) {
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
      return <NewAccount user={user} creating={state.value.kind === 'creating'} />;
    case 'ready':
      return <FamilyArea user={user} profile={state.value.profile} />;
  }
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
      <NotAllowedScreen
        email={user.email}
        onRetry={() => window.location.reload()}
        onSignOut={() => void leave()}
      />
    );
  }
  return (
    <OnboardingScreen
      today={today}
      online={online}
      busy={creating}
      onSubmit={(details) => save(createFamily(user.uid, details, timeZone))}
    />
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
    useCallback<Subscribe<Child[]>>(
      (next, fail) => observeChildren(activeFamilyId, next, fail),
      [activeFamilyId],
    ),
  );
  const photo = useObserved(
    useCallback<Subscribe<string | null>>(
      (next, fail) => observeAvatar(activeFamilyId, activeChildId, next, fail),
      [activeFamilyId, activeChildId],
    ),
  );
  const today = useToday(family.status === 'ready' ? family.value.timeZone : deviceTimeZone());

  useEffect(() => {
    document.title = sync === 'offline-pending' ? 'Baby Care (alterações a enviar)' : 'Baby Care';
  }, [sync]);

  if (family.status === 'error') return <LoadError retry={family.retry} />;
  if (children.status === 'error') return <LoadError retry={children.retry} />;
  if (family.status === 'loading' || children.status === 'loading')
    return <Skeleton label="Abrindo seus registros" />;

  const child = children.value.find(({ id }) => id === activeChildId) ?? children.value[0];
  if (!child) return <Skeleton label="Abrindo seus registros" />;

  const { uid } = user;
  const image = photo.status === 'ready' ? photo.value : null;
  return (
    <Shell notice={sync === 'synced' || sync === 'pending' ? null : <SyncStatus state={sync} />}>
      <Routes>
        <Route
          index
          element={
            <HomeScreen
              child={child}
              today={today}
              avatar={<ChildAvatar name={child.name} photo={image} />}
            />
          }
        />
        <Route
          path="bebe"
          element={
            <ChildScreen
              child={child}
              siblings={children.value}
              photo={image}
              today={today}
              editable={canEdit(family.value.members[uid])}
              onSelect={(id) => save(selectChild(uid, id))}
              onSave={(details) =>
                save(updateChild(uid, activeFamilyId, child.id, details), 'Perfil salvo')
              }
              onPhoto={(dataUrl) =>
                save(
                  dataUrl
                    ? saveAvatar(uid, activeFamilyId, child.id, dataUrl)
                    : removeAvatar(activeFamilyId, child.id),
                  dataUrl ? 'Foto salva' : 'Foto removida',
                )
              }
            />
          }
        />
        <Route
          path="bebe/novo"
          element={
            <NewChildScreen
              today={today}
              onSubmit={(details) =>
                save(addChild(uid, activeFamilyId, details), 'Criança adicionada')
              }
            />
          }
        />
        <Route
          path="ajustes"
          element={
            <SettingsScreen
              name={user.name}
              email={user.email}
              hasPending={sync !== 'synced' && sync !== 'offline'}
              onSignOut={() => void leave()}
              themePicker={<ThemePicker />}
              syncStatus={<SyncStatus state={sync} />}
              version={`${__APP_VERSION__} (${__APP_COMMIT__})`}
            />
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}
