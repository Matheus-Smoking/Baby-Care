import { lazy, Suspense, useEffect, useState } from 'react';
import { isSharedDevice, observeUser, setSharedDevice, signInWithGoogle } from '@/data/auth';
import { LoginScreen } from '@/features/auth/login-screen';
import { ErrorState, Skeleton } from '@/ui/states';
import { clearStored } from './device-store';
import { useObserved } from './use-observed';

// O Firestore só é baixado por quem entrou.
const PrivateArea = lazy(() => import('./private-area'));

/** O login aparece no lugar da tela pedida: ao entrar, a pessoa continua no mesmo endereço. */
export function AuthGate() {
  const user = useObserved(observeUser);
  const [wasSignedIn, setWasSignedIn] = useState(false);
  const signedOut = user.status === 'ready' && user.value === null;

  if (!wasSignedIn && user.status === 'ready' && user.value) setWasSignedIn(true);

  useEffect(() => {
    if (!signedOut) return;
    // Recarregar descarta da memória tudo o que era da conta anterior, inclusive em outras abas.
    if (wasSignedIn) window.location.reload();
    else {
      clearStored();
      void import('@/data/database').then((db) => db.clearLeftoverCache());
    }
  }, [signedOut, wasSignedIn]);

  if (user.status === 'error') {
    return (
      <ErrorState title="Não foi possível verificar sua conta" onRetry={user.retry}>
        Confira a internet e tente de novo.
      </ErrorState>
    );
  }
  if (signedOut && wasSignedIn) return <Skeleton label="Saindo" />;
  if (user.status === 'loading') return <Skeleton label="Verificando sua conta" />;
  if (!user.value) {
    return (
      <LoginScreen
        onSignIn={signInWithGoogle}
        initialShared={isSharedDevice()}
        onSharedChange={(shared) => void setSharedDevice(shared)}
      />
    );
  }
  return (
    <Suspense fallback={<Skeleton label="Abrindo seus registros" />}>
      <PrivateArea key={user.value.uid} user={user.value} />
    </Suspense>
  );
}
