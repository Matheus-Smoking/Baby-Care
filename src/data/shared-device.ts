// Aparelho compartilhado: a sessão e os dados somem ao fechar o navegador.
const KEY = 'baby-care:shared-device';

export const isSharedDevice = () => sessionStorage.getItem(KEY) === '1';

export function markSharedDevice(shared: boolean) {
  if (shared) sessionStorage.setItem(KEY, '1');
  else sessionStorage.removeItem(KEY);
}
