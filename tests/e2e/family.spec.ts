import { readFile } from 'node:fs/promises';
import type { Browser, Page } from '@playwright/test';
import {
  adminGet,
  adminPatchFamily,
  expect,
  expectUsable,
  nav,
  newEmail,
  register,
  signIn,
  test,
} from './account';

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const records = (page: Page) =>
  page.getByRole('region', { name: /^Registros de/ }).getByRole('listitem');
const settings = async (page: Page, link: string) => {
  await nav(page, 'Ajustes');
  await page.getByRole('link', { name: link }).click();
};

async function invite(page: Page, email: string, role: 'Cuidador' | 'Só acompanha') {
  await settings(page, 'Família e convites');
  await button(page, 'Convidar alguém').click();
  await page.getByLabel('E-mail da conta Google').fill(email);
  await page.getByRole('dialog').getByText(role, { exact: true }).click();
  await expectUsable(page);
  await button(page, 'Criar convite').click();
  const link = await page.getByLabel('Link do convite').inputValue();
  await expectUsable(page);
  await button(page, 'Fechar').click();
  await expect(page.getByText('aguardando a pessoa entrar')).toBeVisible();
  return link;
}

async function open(browser: Browser, link: string, email: string) {
  const context = await browser.newContext({ locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  const page = await context.newPage();
  await page.goto(link);
  await signIn(page, email);
  return page;
}

async function join(browser: Browser, link: string, email: string) {
  const page = await open(browser, link, email);
  await expect(page.getByRole('heading', { name: 'Pessoa convidou você' })).toBeVisible();
  await page.getByLabel('Seu nome para a família').fill('Convidada');
  await page.getByText('Concordo com o uso dos dados').click();
  await expectUsable(page);
  await button(page, 'Entrar na família').click();
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  return page;
}

/** Digita a palavra e confirma a conta na janela simulada do Google. */
async function confirmErasure(page: Page, label: string, email: string) {
  await expect(button(page, label)).toBeDisabled();
  await page.getByLabel(/^Digite APAGAR/).fill('apagar');
  await expectUsable(page);
  await confirmAccount(page, label, email);
}

async function confirmAccount(page: Page, label: string, email: string) {
  const popupPromise = page.waitForEvent('popup');
  await button(page, label).click();
  const popup = await popupPromise;
  await popup.waitForLoadState('load');
  await popup.getByText(email).click();
}

test('convite: cuidadora entra, registra com autoria, vira leitora e é removida', async ({
  page,
  browser,
}) => {
  test.slow();
  await register(page);
  await settings(page, 'Família e convites');
  await page.getByLabel('Seu nome para a família').fill('Pessoa');
  await button(page, 'Salvar nome').click();
  await expect(page.getByText('Pessoa (você)')).toBeVisible();
  const email = newEmail();
  // Um novo convite para o mesmo e-mail substitui o anterior.
  const replaced = await invite(page, email, 'Só acompanha');
  const link = await invite(page, email, 'Cuidador');
  expect(link).not.toBe(replaced);
  await expect(button(page, 'Cancelar convite')).toHaveCount(1);
  expect(link).toMatch(/#\/convite\/\w+\/[0-9a-f]{32}$/);

  const guest = await join(browser, link, email);
  await button(guest, 'Fralda').click();
  await button(guest, 'Xixi').click();
  await nav(page, 'Início');
  await expect(records(page)).toHaveCount(1);
  await expect(records(page)).toContainText('por Convidada');

  // O mesmo link não serve de novo.
  const late = await open(browser, link, newEmail());
  await expect(late.getByText('Este convite não vale para esta conta')).toBeVisible();
  await expectUsable(late);
  await late.context().close();

  await settings(page, 'Família e convites');
  await expect(page.getByText('Convites enviados')).toBeHidden();
  await expectUsable(page);
  await button(page, 'Gerenciar Convidada').click();
  await page.getByRole('dialog').getByText('Só acompanha', { exact: true }).click();
  await expectUsable(page);
  await expect(button(guest, 'Mamadeira')).toBeHidden();
  await expect(records(guest)).toHaveCount(1);

  await button(page, 'Remover da família').click();
  await button(page, 'Remover').click();
  await expect(page.getByText('Pessoa removida da família')).toBeVisible();
  await expect(guest.getByText('Você não tem mais acesso a esta família')).toBeVisible();
  await expect(guest.getByText('Bebê Exemplo')).toHaveCount(0);
  await expectUsable(guest);
  await button(guest, 'Limpar este aparelho e continuar').click();
  await expect(guest.getByText('Acesso ainda não liberado')).toBeVisible();
  await guest.context().close();
  await nav(page, 'Início');
  await expect(records(page)).toContainText('Xixi');
});

test('transferir a responsabilidade e sair da família', async ({ page, browser }) => {
  test.slow();
  const ownerEmail = await register(page);
  await settings(page, 'Família e convites');
  await page.getByLabel('Seu nome para a família').fill('Pessoa');
  await button(page, 'Salvar nome').click();
  const email = newEmail();
  const guest = await join(browser, await invite(page, email, 'Só acompanha'), email);
  await button(page, 'Gerenciar Convidada').click();
  await button(page, 'Tornar responsável').click();
  await confirmAccount(page, 'Passar responsabilidade', ownerEmail);
  await expect(button(page, 'Convidar alguém')).toBeHidden();
  await expect(button(guest, 'Mamadeira')).toBeVisible();

  await button(page, 'Sair da família').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Sair da família' }).click();
  await expect(page.getByRole('heading', { name: 'Quem vamos acompanhar?' })).toBeVisible();
  await settings(guest, 'Família e convites');
  await expect(guest.getByText('Convidada (você)')).toBeVisible();
  await expect(guest.getByText('Pessoa', { exact: true })).toHaveCount(0);
  await guest.context().close();
});

test('backup: baixa, apaga a criança, restaura sem duplicar', async ({ page }) => {
  test.slow();
  const email = await register(page);
  await button(page, 'Fralda').click();
  await button(page, 'Ambos').click();
  await button(page, 'Mamadeira').click();
  await page.getByLabel('Observação (opcional)').fill('=1+1');
  await button(page, 'Salvar').click();
  await expect(records(page)).toHaveCount(2);

  await settings(page, 'Backup e exclusão de dados');
  await expectUsable(page);
  const save = async (name: string) => {
    const waiting = page.waitForEvent('download');
    await button(page, name).click();
    return (await waiting).path();
  };
  const csv = await readFile(await save('Baixar planilha'), 'utf8');
  expect(csv).toContain(`'=1+1`);
  const backup = await save('Baixar backup');
  await expect(page.getByText(/^Último backup neste aparelho/)).toBeVisible();

  await button(page, 'Apagar Bebê Exemplo').click();
  await confirmErasure(page, 'Apagar para sempre', email);
  await expect(page.getByText('Criança e registros apagados')).toBeVisible();

  const upload = () => page.getByLabel('Arquivo de backup').setInputFiles(backup);
  await upload();
  await expect(page.getByText('2 registros a acrescentar')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Restaurar').click();
  await expect(page.getByText('Backup restaurado: 2 registros.')).toBeVisible();
  await upload();
  await expect(button(page, 'Nada a restaurar')).toBeDisabled();
  await button(page, 'Fechar').click();

  await page
    .getByLabel('Arquivo de backup')
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText('não é um backup do Baby Care')).toBeVisible();
  await nav(page, 'Início');
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  await expect(records(page)).toHaveCount(2);
});

test('excluir a conta apaga família, perfil e liberação', async ({ page }) => {
  test.slow();
  const email = await register(page);
  await button(page, 'Fralda').click();
  await button(page, 'Xixi').click();
  await expect(records(page)).toHaveCount(1);
  const uid = await page.evaluate(() => localStorage.getItem('baby-care:cache-owner'));
  const profile = await adminGet(`users/${uid}`);
  const familyId = profile?.fields.activeFamilyId?.stringValue;
  const childId = profile?.fields.activeChildId?.stringValue;
  expect(await adminGet(`families/${familyId}`)).not.toBeNull();

  await settings(page, 'Backup e exclusão de dados');
  await button(page, 'Excluir minha conta').click();
  await confirmErasure(page, 'Excluir para sempre', email);
  await expect(button(page, 'Entrar com Google')).toBeVisible({ timeout: 20_000 });
  for (const path of [
    `users/${uid}`,
    `access/${email}`,
    `families/${familyId}`,
    `families/${familyId}/children/${childId}`,
  ])
    expect(await adminGet(path), path).toBeNull();
  expect(await adminGet(`families/${familyId}/children/${childId}/events`)).toEqual({});
});

test('exclusão interrompida da família pode ser retomada', async ({ page }) => {
  await register(page);
  await adminPatchFamily(page, { deletingAt: { timestampValue: new Date().toISOString() } });
  await expect(page.getByText('Esta família está sendo apagada')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Continuar apagando').click();
  await expect(page.getByRole('heading', { name: 'Quem vamos acompanhar?' })).toBeVisible();
});
