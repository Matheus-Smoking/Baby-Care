import type { Page } from '@playwright/test';
import { expect, expectUsable, nav, register, test } from './account';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const sheet = (page: Page) => page.getByRole('dialog');

test('atalhos: mostra ordenha e penico, cria atividade e esconder não apaga registro', async ({
  page,
}) => {
  await register(page);
  await expect(button(page, 'Penico')).toBeHidden();
  await nav(page, 'Ajustes');
  await page.getByRole('link', { name: 'Atalhos e atividades' }).click();
  // A caixa segue o que foi salvo, e não o clique: muda um instante depois.
  await page.getByLabel('Penico').click();
  await expect(page.getByLabel('Penico')).toBeChecked();
  await page.getByLabel('Nova atividade').fill('Natação');
  await button(page, 'Adicionar').click();
  await expect(page.getByText('Natação', { exact: true })).toBeVisible();
  await page.getByLabel('Nova atividade').fill('natacao');
  await button(page, 'Adicionar').click();
  await expect(page.getByText('Esta atividade já está na lista.')).toBeVisible();
  await expectUsable(page);

  await nav(page, 'Início');
  await button(page, 'Penico').click();
  await sheet(page).getByLabel('Fez xixi').check();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /Penico.*xixi/ })).toBeVisible();

  await button(page, 'Atividade').click();
  await button(page, 'Salvar').click();
  await expect(page.getByText('Escolha a atividade.')).toBeVisible();
  await button(page, 'Natação').click();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /^Natação/ })).toBeVisible();

  await nav(page, 'Ajustes');
  await page.getByRole('link', { name: 'Atalhos e atividades' }).click();
  await page.getByLabel('Penico').click();
  await expect(page.getByLabel('Penico')).not.toBeChecked();
  await nav(page, 'Início');
  await expect(button(page, 'Penico')).toBeHidden();
  await expect(page.getByRole('button', { name: /Penico.*xixi/ })).toBeVisible();
});

test('ordenha: cronômetro, soma dos lados e fora da alimentação do bebê', async ({ page }) => {
  await register(page);
  await page.goto('#/novo/ordenha');
  await button(page, 'Iniciar cronômetro').click();
  await expect(region(page, 'Ordenha em andamento')).toBeVisible();
  await page.reload();
  await expect(region(page, 'Ordenha em andamento')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Terminou').click();
  await sheet(page).getByLabel('Esquerdo (ml)').fill('60');
  await sheet(page).getByLabel('Direito (ml)').fill('50');
  await expect(sheet(page).getByLabel('Total (ml)')).toHaveValue('110');
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /Ordenha.*110 ml/ })).toBeVisible();
  await expect(region(page, 'Ordenha em andamento')).toBeHidden();
  await expect(page.getByText('Peito, mamadeira e refeições')).toBeVisible();
});

test('bruços: inicia, encerra, desfaz e registra o que já aconteceu', async ({ page }) => {
  await register(page);
  await button(page, 'Bruços').click();
  await button(page, 'Iniciar cronômetro').click();
  await region(page, 'Bruços em andamento').getByRole('button', { name: 'Terminou' }).click();
  await expect(page.getByRole('button', { name: /^Bruços.*menos de 1 min/ })).toBeVisible();
  await button(page, 'Desfazer').click();
  await expect(region(page, 'Bruços em andamento')).toBeVisible();
  await page.goto('#/novo/brucos-passada');
  await button(page, 'Salvar').click();
  await expect(sheet(page).getByText('Informe data e hora.')).toBeVisible();
});
