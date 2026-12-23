import { useState } from 'react';

/** Valor de quando a tela abriu: mudanças de outro aparelho não mexem no formulário aberto. */
export function useFirst<T>(read: () => T): T {
  const [first] = useState(read);
  return first;
}
