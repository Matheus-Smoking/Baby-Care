import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import type { SignInFailure } from '@/data/auth';
import { LoginScreen } from './login-screen';

afterEach(cleanup);

const open = (result: SignInFailure | null) => {
  const onSignIn = vi.fn(() => Promise.resolve(result));
  render(
    <MemoryRouter>
      <LoginScreen onSignIn={onSignIn} initialShared={false} onSharedChange={vi.fn()} />
    </MemoryRouter>,
  );
  return onSignIn;
};

test.each([
  ['popup-blocked', 'Permita pop-ups'],
  ['network', 'Confira a internet'],
  ['unauthorized-domain', 'não foi autorizado'],
  ['unavailable', 'não foi ativado'],
  ['unknown', 'Tente de novo'],
] as const)('falha %s explica e deixa tentar de novo', async (failure, message) => {
  const onSignIn = open(failure);
  await userEvent.click(screen.getByRole('button', { name: 'Entrar com Google' }));
  expect((await screen.findByRole('alert')).textContent).toContain(message);
  await userEvent.click(screen.getByRole('button', { name: 'Entrar com Google' }));
  expect(onSignIn).toHaveBeenCalledTimes(2);
});

test('fechar a janela do Google não é tratado como erro', async () => {
  open('popup-closed');
  await userEvent.click(screen.getByRole('button', { name: 'Entrar com Google' }));
  expect(await screen.findByRole('button', { name: 'Entrar com Google' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});
