import { deleteAccount, signOut } from '@/data/auth';
import { clearLocalData } from '@/data/database';
import { eraseAccess } from '@/data/erasure';
import { stopSound } from '@/features/sounds/player';
import { clearStored } from './device-store';

export const LAST_BACKUP = 'baby-care:last-backup';

async function clearDevice() {
  localStorage.removeItem(LAST_BACKUP);
  clearStored();
  stopSound();
  try {
    await clearLocalData();
  } catch {
    // Outra aba ainda usa a cópia local. Ela fica marcada e é apagada na próxima abertura.
  }
}

export async function leave() {
  await clearDevice();
  await signOut();
}

/** Continua com a mesma conta, sem nada da família anterior no aparelho. */
export async function startOver(path = window.location.hash) {
  await clearDevice();
  window.location.hash = path;
  window.location.reload();
}

/** Últimos passos da exclusão de conta. Ao sair do Google, a página recarrega e limpa o resto. */
export const accountSteps = (email: string) => [() => eraseAccess(email), deleteAccount];
