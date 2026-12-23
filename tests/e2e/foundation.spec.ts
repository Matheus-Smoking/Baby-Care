import AxeBuilder from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

/** Todo teste falha se houver erro no console ou arquivo não encontrado. */
const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
      page.on('pageerror', (e) => problems.push(e.message));
      page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

const pages = [
  { path: '#/', title: 'Baby Care' },
  { path: '#/componentes', title: 'Componentes' },
];

for (const { path, title } of pages) {
  for (const theme of ['light', 'dark', 'night']) {
    test(`${title} no tema ${theme}: acessível e sem rolagem lateral`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('baby-care:theme', t), theme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual(
        [],
      );

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);

      const small = await page
        .locator('button, nav a, input:not([type=radio])')
        .evaluateAll((all) =>
          all
            .map((el) => ({ el: el.outerHTML.slice(0, 80), box: el.getBoundingClientRect() }))
            .filter(({ box }) => box.width < 48 || box.height < 47.5)
            .map(({ el }) => el),
        );
      expect(small).toEqual([]);
    });
  }
}

test('recarregar uma rota interna mantém a tela', async ({ page }) => {
  await page.goto('#/componentes');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Componentes' })).toBeVisible();
});

test('endereço desconhecido leva de volta ao início', async ({ page }) => {
  await page.goto('#/nao-existe');
  await page.getByRole('button', { name: 'Ir para o início' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Baby Care' })).toBeVisible();
});

test('navegação e tema escolhido sobrevivem à recarga', async ({ page }) => {
  await page.goto('');
  await page.getByText('Noite', { exact: true }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Noite' })).toBeChecked();
  await page.getByRole('link', { name: 'Componentes' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'night');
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
  await expect(page.getByText('Pronto', { exact: true })).toBeVisible();
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('Sem internet', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Componentes' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Componentes' })).toBeVisible();
});

test('manifesto e ícones existem', async ({ page, request }) => {
  await page.goto('');
  const href = await page
    .locator('link[rel=manifest]')
    .evaluate((l) => (l as HTMLLinkElement).href);
  const manifest = (await (await request.get(href)).json()) as { icons: { src: string }[] };
  for (const { src } of manifest.icons) {
    const icon = await request.get(new URL(src, href).href);
    expect(icon.headers()['content-type']).toBe('image/png');
  }
});
