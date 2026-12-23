import { FirebaseError } from 'firebase/app';
import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  connectAuthEmulator,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { app, useEmulators } from './firebase/app';
import { isSharedDevice, markSharedDevice } from './shared-device';

export interface AuthUser {
  uid: string;
  name: string;
  email: string;
}

export type SignInFailure =
  'popup-blocked' | 'popup-closed' | 'network' | 'unauthorized-domain' | 'unavailable' | 'unknown';

const auth = initializeAuth(app, {
  // Só a sessão no aparelho compartilhado: com a lista completa, recarregar a página
  // migraria o login para o armazenamento permanente.
  persistence: isSharedDevice()
    ? browserSessionPersistence
    : [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'pt-BR';
if (useEmulators) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });

export const observeUser = (
  onUser: (user: AuthUser | null) => void,
  onError: (error: Error) => void,
) =>
  onAuthStateChanged(
    auth,
    (user) =>
      onUser(
        user && { uid: user.uid, name: user.displayName ?? '', email: user.email ?? 'sem e-mail' },
      ),
    onError,
  );

/** Chamado ao marcar a opção, e não ao entrar: esperar antes do popup faria o Safari bloqueá-lo. */
export async function setSharedDevice(shared: boolean) {
  markSharedDevice(shared);
  await setPersistence(auth, shared ? browserSessionPersistence : indexedDBLocalPersistence);
}

export { isSharedDevice };

const failures: Record<string, SignInFailure> = {
  'auth/popup-blocked': 'popup-blocked',
  'auth/popup-closed-by-user': 'popup-closed',
  'auth/cancelled-popup-request': 'popup-closed',
  'auth/user-cancelled': 'popup-closed',
  'auth/network-request-failed': 'network',
  'auth/unauthorized-domain': 'unauthorized-domain',
  'auth/operation-not-allowed': 'unavailable',
  'auth/configuration-not-found': 'unavailable',
};

export const toSignInFailure = (error: unknown): SignInFailure =>
  (error instanceof FirebaseError ? failures[error.code] : undefined) ?? 'unknown';

/** Retorna o motivo da falha ou `null` se entrou. */
export async function signInWithGoogle(): Promise<SignInFailure | null> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    await signInWithPopup(auth, provider);
    return null;
  } catch (error) {
    return toSignInFailure(error);
  }
}

export const signOut = () => firebaseSignOut(auth);
