import { expect, expectUsable, test } from './support';

const pages = [
  { path: '#/', title: 'Baby Care' },
  { path: '#/privacidade', title: 'Como seus dados são usados' },
  { path: '#/componentes', title: 'Componentes' },
];

for (const { path, title } of pages) {
  for (const theme of ['light', 'dark', 'night']) {
    test(`${title} no tema ${theme}: acessível e sem rolagem lateral`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('baby-care:theme', t), theme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expectUsable(page);
    });
  }
}

test('recarregar uma rota interna mantém a tela', async ({ page }) => {
  await page.goto('#/componentes');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Componentes' })).toBeVisible();
});

test('sem login, toda rota privada mostra a entrada', async ({ page }) => {
  for (const path of ['#/bebe', '#/bebe/novo', '#/ajustes', '#/nao-existe']) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  }
});

test('sem escolha, segue o tema do aparelho', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('');
  const light = await background();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(background).not.toBe(light);
});

test('excluir pede confirmação e pode ser desfeito', async ({ page }) => {
  await page.goto('#/componentes');
  const trigger = page.getByRole('button', { name: 'Excluir exemplo' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Excluir o exemplo?' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();

  await trigger.click();
  await dialog.getByRole('button', { name: 'Excluir', exact: true }).click();
  await expect(page.getByText('Nada por aqui')).toBeVisible();
  await page.getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.getByText('Este é o bloco de exemplo.')).toBeVisible();
});

test('abre sem internet depois da primeira visita', async ({ page, context }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
});

test('manifesto e ícones existem', async ({ page, request }) => {
  await page.goto('');
  const href = await page
    .locator('link[rel=manifest]')
    .evaluate((l) => (l as HTMLLinkElement).href);
  const manifest = (await (await request.get(href)).json()) as {
    icons: { src: string }[];
    shortcuts: { url: string }[];
  };
  // Os atalhos do ícone abrem formulários: nenhum grava sozinho.
  expect(manifest.shortcuts).toHaveLength(4);
  for (const { url } of manifest.shortcuts) expect(url).toContain('/Baby-Care/#/novo/');
  expect((await request.get(new URL('notification-click.js', href).href)).ok()).toBe(true);
  for (const { src } of manifest.icons) {
    const icon = await request.get(new URL(src, href).href);
    expect(icon.headers()['content-type']).toBe('image/png');
  }
});
