import type { Page } from '@playwright/test';
import { breakTimer, day, expect, expectUsable, nav, register, signIn, test } from './account';

const local = (minutesAgo: number) =>
  new Date(Date.now() - 3 * 3_600_000 - minutesAgo * 60_000).toISOString().slice(0, 16);
const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' });
const startSleep = (page: Page) => button(page, /^Dorm(iu|ir à noite)$/).click();
const running = (page: Page) => page.getByRole('region', { name: 'Sono em andamento' });
/** Registros de hoje e de ontem: o teste também passa se rodar perto da meia-noite. */
const records = (page: Page) =>
  page.getByRole('region', { name: /^Registros de/ }).getByRole('button');
const undo = (page: Page) => button(page, 'Desfazer').click();

test('sono: um toque inicia, recarregar mantém, ajustar, despertar, encerrar e desfazer', async ({
  page,
}) => {
  await register(page);
  await expect(page.getByText('Nenhum registro hoje')).toBeVisible();
  await expectUsable(page);
  await startSleep(page);
  await expect(running(page)).toBeVisible();
  await page.reload();
  await expect(running(page)).toBeVisible();

  await button(page, 'Ajustar').click();
  await page.getByLabel('Dormiu', { exact: true }).fill(local(-30));
  await button(page, 'Salvar').click();
  await expect(page.getByText('não pode ser no futuro')).toBeVisible();
  await page.getByLabel('Dormiu', { exact: true }).fill(local(90));
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(running(page).getByRole('timer')).toContainText('1:30:');

  await button(page, 'Só despertou').click();
  await expect(running(page).getByText('Despertou')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Voltou a dormir').click();
  await expect(running(page).getByText('1 despertar')).toBeVisible();
  await button(page, 'Acordou').click();
  await expect(running(page)).toBeHidden();
  await expect(records(page)).toHaveCount(1);
  await expect(records(page)).toContainText('1 h');

  await undo(page);
  await expect(running(page)).toBeVisible();
  await expect(records(page)).toHaveCount(0);
  await button(page, 'Acordou').click();
  await expect(records(page)).toHaveCount(1);
  await expect(page.getByText('Acordado há')).toBeVisible();
});

test('mamadeira: repete a última em 2 toques, edita, exclui e desfaz', async ({ page }) => {
  await register(page);
  await button(page, 'Mamadeira').click();
  await page.getByLabel('Quantidade (ml)').fill('90');
  await page.getByText('Fórmula').click();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(records(page)).toHaveCount(1);

  await button(page, 'Mamadeira').click();
  await expect(page.getByText('Igual à última: 90 ml, fórmula.')).toBeVisible();
  await button(page, 'Salvar').click();
  await expect(records(page)).toHaveCount(2);
  await expect(page.getByText('mamadeira 180 ml')).toBeVisible();

  await records(page).first().click();
  await page.getByLabel('Quantidade (ml)').fill('400');
  await button(page, 'Salvar').click();
  await expect(page.getByRole('alert')).toContainText('400 ml é bem mais');
  await page.getByLabel('Quantidade (ml)').fill('120');
  await button(page, 'Salvar mesmo assim').click();
  await expect(page.getByText('mamadeira 210 ml')).toBeVisible();

  await records(page).first().click();
  await button(page, 'Excluir').click();
  await expect(records(page)).toHaveCount(1);
  await undo(page);
  await expect(records(page)).toHaveCount(2);
  await expectUsable(page);
});

test('fralda: 2 toques, "ambos" soma nos dois e detalhes são opcionais', async ({ page }) => {
  await register(page);
  await button(page, 'Fralda').click();
  await expectUsable(page);
  await button(page, 'Ambos').click();
  await expect(page.getByText('1 xixi · 1 cocô')).toBeVisible();

  await button(page, 'Fralda').click();
  await button(page, 'Informar horário ou detalhes').click();
  await page.getByText('Cocô', { exact: true }).click();
  await page.getByText('Amarelo').click();
  await page.getByText('Pastoso').click();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByText('1 xixi · 2 cocô')).toBeVisible();
  await expect(page.getByText('Amarelo · Pastoso')).toBeVisible();
  await expect(page.getByText('2 trocas')).toBeVisible();
});

test('peito: alterna, pausa, encerra e sugere o outro lado', async ({ page }) => {
  await register(page);
  await button(page, 'Peito').click();
  await expectUsable(page);
  await button(page, 'Esquerdo').click();
  const card = page.getByRole('region', { name: 'Mamada em andamento' });
  await expect(card.getByRole('button', { name: /Esquerdo/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await card.getByRole('button', { name: /Direito/ }).click();
  await expect(card.getByRole('button', { name: /Direito/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.reload();
  await expect(card.getByText('Mamando')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Pausar').click();
  await expect(card.getByText('Mamada em pausa')).toBeVisible();
  await button(page, 'Terminou').click();
  await expect(card).toBeHidden();
  await expect(records(page)).toHaveCount(1);

  await button(page, 'Peito').click();
  await expect(page.getByText('terminou no lado direito')).toBeVisible();
  await button(page, 'Registrar mamada que já aconteceu').click();
  await page.getByLabel('Início').fill(local(60));
  await button(page, 'Adicionar outro lado').click();
  await expect(page.getByText('Total: 20 min')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByText('esquerdo 10 min · direito 10 min')).toBeVisible();
});

test('sono manual avisa coincidência; sair sem salvar pede confirmação', async ({ page }) => {
  await register(page);
  const add = async (from: number, to: number) => {
    await button(page, 'Registrar sono que já aconteceu').click();
    await page.getByLabel('Dormiu', { exact: true }).fill(local(from));
    await page.getByLabel('Acordou', { exact: true }).fill(local(to));
    await button(page, 'Salvar').click();
  };
  await add(300, 240);
  await expect(records(page)).toHaveCount(1);
  await add(270, 200);
  await expect(page.getByRole('alert')).toContainText('coincide com outro sono');
  await expect(records(page)).toHaveCount(1);

  await page.goBack();
  await expect(page.getByRole('dialog', { name: 'Sair sem salvar?' })).toBeVisible();
  await button(page, 'Continuar editando').click();
  await expect(page.getByLabel('Dormiu', { exact: true })).toHaveValue(local(270));
  await button(page, 'Fechar').click();
  await button(page, 'Sair sem salvar').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(records(page)).toHaveCount(1);

  // Sem alterações, o botão voltar do aparelho fecha direto.
  await button(page, 'Mamadeira').click();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
});

test('sem internet, registra o dia, recarrega e envia ao reconectar', async ({
  page,
  context,
  problems,
}) => {
  await register(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByText('Nenhum registro hoje')).toBeVisible();
  await context.setOffline(true);
  await startSleep(page);
  await button(page, 'Fralda').click();
  await button(page, 'Xixi').click();
  await button(page, 'Mamadeira').click();
  await button(page, 'Salvar').click();
  await button(page, 'Acordou').click();
  await expect(records(page)).toHaveCount(3);
  await expect(page.getByText('Salvo no aparelho').first()).toBeVisible();
  await page.reload();
  await expect(records(page)).toHaveCount(3);
  await context.setOffline(false);
  await nav(page, 'Ajustes');
  await expect(page.getByText('Sincronizado', { exact: true })).toBeVisible({ timeout: 20_000 });
  await nav(page, 'Início');
  await expect(records(page)).toHaveCount(3);
  const expected = /net::ERR_|Could not reach Cloud Firestore/;
  problems.splice(0, problems.length, ...problems.filter((p) => !expected.test(p)));
});

test('dois aparelhos: o sono aparece nos dois e encerrar em ambos gera um registro', async ({
  page,
  context,
  browser,
  baseURL,
  problems,
}) => {
  const email = await register(page);
  const other = await browser.newContext({ baseURL: baseURL ?? '' });
  const second = await other.newPage();
  await second.goto('');
  await signIn(second, email, false);
  await expect(second.getByText('Nenhum registro hoje')).toBeVisible();
  await startSleep(page);
  await expect(running(second)).toBeVisible();

  await context.setOffline(true);
  await button(page, 'Acordou').click();
  await expect(records(page)).toHaveCount(1);
  await button(second, 'Acordou').click();
  await expect(records(second)).toHaveCount(1);
  // O próximo sono já começou no outro aparelho quando este volta a ter internet.
  await startSleep(second);
  await context.setOffline(false);
  await expect(running(page)).toBeVisible({ timeout: 20_000 });
  await expect(records(page)).toHaveCount(1);
  await expect(records(second)).toHaveCount(1);
  await expect(running(second)).toBeVisible();
  await other.close();
  const expected = /net::ERR_|Could not reach Cloud Firestore|403|permission/i;
  problems.splice(0, problems.length, ...problems.filter((p) => !expected.test(p)));
});

test('registros não se misturam entre crianças', async ({ page }) => {
  await register(page);
  await button(page, 'Fralda').click();
  await button(page, 'Xixi').click();
  await expect(records(page)).toHaveCount(1);
  await nav(page, 'Bebê');
  await button(page, 'Adicionar outra criança').click();
  await expect(page.getByRole('heading', { name: 'Nova criança' })).toBeVisible();
  await page.getByLabel('Nome ou apelido').fill('Segunda');
  await page.getByLabel('Data de nascimento').fill(day(-10));
  await button(page, 'Adicionar').click();
  await expect(page.getByRole('heading', { name: 'Segunda' })).toBeVisible();
  await expect(page.getByText('Nenhum registro hoje')).toBeVisible();
  await expect(records(page)).toHaveCount(0);
});

test('cronômetro com dados inválidos não derruba a tela e pode ser descartado', async ({
  page,
}) => {
  await register(page);
  await breakTimer(page);
  await expect(page.getByText('está com dados inválidos')).toBeVisible();
  await expect(page.getByText('Nenhum registro hoje')).toBeVisible();
  await button(page, 'Descartar cronômetro').click();
  await expect(page.getByText('está com dados inválidos')).toBeHidden();
  await startSleep(page);
  await expect(running(page)).toBeVisible();
});
