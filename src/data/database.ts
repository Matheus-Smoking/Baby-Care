import {
  clearIndexedDbPersistence,
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  onSnapshotsInSync,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore';
import { app, useEmulators } from './firebase/app';
import { startAppCheck } from './firebase/app-check';
import { isSharedDevice } from './shared-device';

// O cache do Firestore é um só por projeto, sem separar contas. Guardamos de quem ele é
// para apagá-lo quando outra pessoa entrar ou quando a limpeza na saída não tiver terminado.
const OWNER_KEY = 'baby-care:cache-owner';
/** Até quando a cópia local do histórico de cada criança foi conferida com o servidor. */
const HISTORY_PREFIX = 'baby-care:historico:';

let current: Firestore | null = null;

function create(): Firestore {
  const db = initializeFirestore(app, {
    localCache: isSharedDevice()
      ? memoryLocalCache()
      : persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  if (useEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return db;
}

/** Falha se outra aba ainda usa o cache; a marca continua e a limpeza é tentada depois. */
async function wipe(db: Firestore) {
  await terminate(db);
  await clearIndexedDbPersistence(db);
  localStorage.removeItem(OWNER_KEY);
  Object.keys(localStorage)
    .filter((key) => key.startsWith(HISTORY_PREFIX))
    .forEach((key) => localStorage.removeItem(key));
}

/** Aparelho compartilhado não tem cópia local, então também não guarda a marca. */
export function readHistoryMark(childId: string) {
  return isSharedDevice() ? null : localStorage.getItem(HISTORY_PREFIX + childId);
}

export function saveHistoryMark(childId: string, mark: string) {
  if (isSharedDevice()) return;
  try {
    localStorage.setItem(HISTORY_PREFIX + childId, mark);
  } catch {
    // Sem espaço: só custa ler o servidor de novo na próxima abertura.
  }
}

export async function openDatabase(uid: string) {
  if (current) return;
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner !== null && owner !== uid) await wipe(create());
  await startAppCheck();
  current = create();
  if (!isSharedDevice()) localStorage.setItem(OWNER_KEY, uid);
  notePendingWrites();
}

export function database(): Firestore {
  if (!current) throw new Error('Banco usado antes de openDatabase');
  return current;
}

export async function clearLocalData() {
  const db = current ?? create();
  current = null;
  await wipe(db);
}

/** Sessão encerrada em outra aba ou pelo Google: apaga a cópia local que tiver ficado. */
export async function clearLeftoverCache() {
  if (localStorage.getItem(OWNER_KEY) === null) return;
  try {
    await clearLocalData();
  } catch {
    // Outra aba ainda usa a cópia; a marca permanece para a próxima tentativa.
  }
}

// ---- Situação do envio

let pending = false;
let round = 0;
const listeners = new Set<() => void>();

const setPending = (value: boolean) => {
  if (pending === value) return;
  pending = value;
  listeners.forEach((listener) => listener());
};

/**
 * Chamar após gravar. Também cobre gravações que ficaram na fila de uma visita anterior.
 * O primeiro aviso de onSnapshotsInSync entra na fila depois da gravação local: só então é
 * verdade que a alteração está salva no aparelho.
 */
function notePendingWrites() {
  const db = current;
  if (!db) return;
  const mine = ++round;
  let seen = false;
  const stop = onSnapshotsInSync(db, () => {
    if (seen) return;
    seen = true;
    queueMicrotask(() => stop());
    if (mine === round) trackPending(db, mine);
  });
}

function trackPending(db: Firestore, mine: number) {
  setPending(true);
  waitForPendingWrites(db).then(
    () => mine === round && setPending(false),
    () => mine === round && setPending(false), // sessão trocada ou encerrada
  );
}

/** A tela não espera o servidor: sem internet, a promessa só resolve na reconexão. */
export function write(promise: Promise<void>): Promise<void> {
  notePendingWrites();
  return promise;
}

export const hasPendingWrites = () => pending;
export const observePendingWrites = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
