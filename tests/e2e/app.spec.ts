import type { Page } from '@playwright/test';
import { expect, expectUsable, test } from './support';

const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/demo-baby-care/databases/(default)/documents';
const day = (offset: number) =>
  new Date(Date.now() - 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

let counter = 0;
const newEmail = () => `teste-${process.pid}-${Date.now()}-${counter++}@example.com`;

/** Faz o que o dono do projeto faria no console. */
async function allow(email: string) {
  const response = await fetch(`${FIRESTORE}/access/${email}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { enabled: { booleanValue: true } } }),
  });
  expect(response.ok).toBe(true);
}

async function signIn(page: Page, email: string, isNew = true) {
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: 'Entrar com Google' }).click();
  const popup = await popupPromise;
  // A janela simulada só reage aos cliques depois de carregar os próprios scripts.
  await popup.waitForLoadState('load');
  if (isNew) {
    await popup.locator('#add-account-button').click();
    await popup.locator('#email-input').fill(email);
    await popup.locator('#display-name-input').fill('Pessoa de Teste');
    await popup.locator('#sign-in').click();
  } else {
    await popup.getByText(email).click();
  }
  await expect.poll(() => popup.isClosed(), { timeout: 10_000 }).toBe(true);
}

async function register(page: Page, email = newEmail()) {
  await allow(email);
  await page.goto('');
  await signIn(page, email);
  await page.getByLabel('Nome ou apelido').fill('Bebê Exemplo');
  await page.getByLabel('Data de nascimento').fill(day(-45));
  await page.getByText('Sou responsável pela criança').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  return email;
}

const firestoreDatabases = (page: Page) =>
  page.evaluate(async () =>
    (await indexedDB.databases()).map((d) => d.name).filter((n) => n?.startsWith('firestore')),
  );

const nav = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();

test('conta não liberada não passa', async ({ page }) => {
  await page.goto('');
  await signIn(page, newEmail());
  await expect(page.getByText('Acesso ainda não liberado')).toBeVisible();
  await expectUsable(page);
  await page.getByRole('button', { name: 'Usar outra conta' }).click();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
});

test('primeiro acesso valida, cadastra e mantém a sessão', async ({ page }) => {
  const email = newEmail();
  await allow(email);
  await page.goto('');
  await signIn(page, email);
  await expect(page.getByRole('heading', { name: 'Quem vamos acompanhar?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Começar' })).toBeDisabled();
  await page.getByText('Sou responsável pela criança').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByText('Informe um nome ou apelido.')).toBeVisible();
  await page.getByLabel('Nome ou apelido').fill('Bebê Exemplo');
  await page.getByLabel('Data de nascimento').fill(day(3));
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByText('não pode ser no futuro')).toBeVisible();
  await expectUsable(page);
  await page.getByLabel('Data de nascimento').fill(day(-45));
  await page.getByRole('button', { name: 'Começar' }).click();

  await expect(page.getByText('6 semanas e 3 dias')).toBeVisible();
  await expectUsable(page);
  await page.reload();
  await expect(page.getByText('6 semanas e 3 dias')).toBeVisible();
});

test('entra e continua na tela pedida; dados chegam a outro aparelho', async ({
  page,
  browser,
  baseURL,
}) => {
  const email = await register(page);
  const other = await browser.newContext({ baseURL: baseURL ?? '' });
  const second = await other.newPage();
  await second.goto('#/bebe');
  await signIn(second, email, false);
  await expect(second.getByRole('heading', { name: 'Perfil de Bebê Exemplo' })).toBeVisible();

  await second.getByLabel('Nome ou apelido').fill('Nome Novo');
  await second.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('heading', { name: 'Nome Novo' })).toBeVisible();
  await other.close();
});

test('edita sem internet, avisa e envia ao reconectar', async ({ page, context, problems }) => {
  await register(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await nav(page, 'Bebê');
  await context.setOffline(true);
  await page.getByLabel('Nome ou apelido').fill('Sem Internet');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText('Salvo no aparelho').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Perfil de Sem Internet' })).toBeVisible();
  await expect(page.getByText('Salvo no aparelho').first()).toBeVisible();

  await nav(page, 'Ajustes');
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByRole('dialog', { name: 'Sair e perder alterações?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancelar' }).click();

  await context.setOffline(false);
  await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible({ timeout: 20_000 });
  // Sem rede, o navegador e o Firestore registram as tentativas de conexão como erro.
  const expected = /net::ERR_|Could not reach Cloud Firestore/;
  problems.splice(0, problems.length, ...problems.filter((p) => !expected.test(p)));
});

test('sair apaga a cópia local e outra conta não vê nada', async ({ page }) => {
  await register(page);
  await nav(page, 'Ajustes');
  await expectUsable(page);
  await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('baby-care:cache-owner'))).toBeNull();
  expect(await firestoreDatabases(page)).toEqual([]);

  const second = newEmail();
  await allow(second);
  await signIn(page, second);
  await expect(page.getByRole('heading', { name: 'Quem vamos acompanhar?' })).toBeVisible();
});

test('sair em uma aba encerra a outra', async ({ page, context }) => {
  await register(page);
  const tab = await context.newPage();
  await tab.goto('#/ajustes');
  await tab.getByRole('button', { name: 'Sair' }).click();
  await expect(tab.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('baby-care:cache-owner')))
    .toBeNull();
});

test('aparelho compartilhado não guarda registros nem sessão', async ({ page, context }) => {
  await page.goto('');
  await page.getByText('Este aparelho é compartilhado').click();
  await register(page);
  expect(await firestoreDatabases(page)).toEqual([]);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  // O armazenamento permanente, que sobrevive ao fechar o navegador, não tem a sessão.
  const fresh = await context.newPage();
  await fresh.goto('');
  await expect(fresh.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
});

test('foto, segunda criança e troca sem misturar dados', async ({ page }) => {
  await register(page);
  await nav(page, 'Bebê');
  await page.getByLabel('Foto da criança').setInputFiles('public/icon-192.png');
  await expect(page.locator('main img')).toBeVisible();
  await expectUsable(page);
  await page.getByRole('button', { name: 'Adicionar outra criança' }).click();
  await expect(page.getByRole('heading', { name: 'Nova criança' })).toBeVisible();
  await page.getByLabel('Nome ou apelido').fill('Segunda');
  await page.getByLabel('Data de nascimento').fill(day(-10));
  await page.getByText('Nasceu antes de 37 semanas').click();
  await page.getByLabel('Data prevista do parto').fill(day(30));
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Segunda' })).toBeVisible();
  await expect(page.getByText('10 dias')).toBeVisible();
  await expect(page.getByText('A idade corrigida começa')).toBeVisible();
  await expect(page.locator('main img')).toHaveCount(0);

  await nav(page, 'Bebê');
  await page.getByText('Bebê Exemplo', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Perfil de Bebê Exemplo' })).toBeVisible();
  await expect(page.getByLabel('Data de nascimento')).toHaveValue(day(-45));
  await expect(page.locator('main img')).toBeVisible();
  await page.getByRole('button', { name: 'Remover' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect(page.locator('main img')).toHaveCount(0);
});
