import { FirebaseError } from 'firebase/app';

export type Next<T> = (value: T) => void;
export type Fail = (error: Error) => void;

/** Converte exceção de leitura em erro do observador, em vez de derrubar o listener. */
export const guarded =
  <S, T>(read: (snapshot: S) => T, next: Next<T>, fail: Fail) =>
  (snapshot: S) => {
    let value: T;
    try {
      value = read(snapshot);
    } catch (error) {
      fail(error instanceof Error ? error : new Error(String(error)));
      return;
    }
    next(value);
  };

/** O servidor recusou: a pessoa não tem (ou não tem mais) acesso. */
export const isDenied = (error: unknown) =>
  error instanceof FirebaseError && error.code === 'permission-denied';
