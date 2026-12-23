import type { Page } from '@playwright/test';
import { day, expect, expectUsable, register, seedSleeps, test } from './account';

const MINUTE = 60_000;
const card = (page: Page) => page.getByRole('region', { name: 'Próximo sono' });
const section = (page: Page, name: string) => page.getByRole('region', { name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const choose = (page: Page, group: string, option: string) =>
  page.getByRole('group', { name: group, exact: true }).getByText(option, { exact: true }).click();
const at = (date: string, clock: string) => Date.parse(`${date}T${clock}:00-03:00`);

/** Dez dias regulares, de 3 a 12 dias atrás, e uma soneca que acabou há 30 minutos. */
const history = () => [
  ...Array.from({ length: 10 }, (_, i) => -12 + i).flatMap((offset) => [
    {
      startAt: at(day(offset - 1), '20:00'),
      endAt: at(day(offset), '06:30'),
      kind: 'night' as const,
    },
    { startAt: at(day(offset), '09:00'), endAt: at(day(offset), '10:00'), kind: 'nap' as const },
    { startAt: at(day(offset), '12:30'), endAt: at(day(offset), '13:30'), kind: 'nap' as const },
    { startAt: at(day(offset), '16:00'), endAt: at(day(offset), '17:00'), kind: 'nap' as const },
  ]),
  { startAt: Date.now() - 90 * MINUTE, endAt: Date.now() - 30 * MINUTE, kind: 'nap' as const },
];

test('recém-nascido: só a faixa ampla da idade, com fonte e sem horário exato', async ({
  page,
}) => {
  await register(page);
  await expect(card(page)).toContainText('Registre um sono');
  await seedSleeps(page, [
    { startAt: Date.now() - 60 * MINUTE, endAt: Date.now() - 10 * MINUTE, kind: 'nap' },
  ]);
  await expect(card(page)).toContainText('Faixa ampla da idade');
  await expect(card(page)).not.toContainText('Mais provável');
  await expect(card(page).getByRole('link', { name: 'Cleveland Clinic' })).toBeVisible();
  await expectUsable(page);
});

test('previsão: aprende com o histórico, explica a conta e compara com o real', async ({
  page,
}) => {
  await register(page, undefined, day(-180));
  await seedSleeps(page, history());
  await page.reload();
  await expect(card(page)).toContainText('Mais provável às');
  await expect(card(page)).toContainText(/Confiança (baixa|média|alta)/);
  await expectUsable(page);

  await page.getByRole('link', { name: 'Sono em detalhes' }).click();
  await expect(section(page, 'Por que este horário?')).toContainText('O histórico pesou');
  await expect(section(page, 'Resto do dia')).toContainText('Mais provável');
  await expect(section(page, 'Últimos 7 dias')).toContainText('com registro');
  await expect(section(page, 'Previsto e real')).toContainText('a diferença média foi');
  await expectUsable(page);

  // Na segunda abertura do dia o histórico vem da cópia do aparelho.
  const marks = () =>
    page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('historico')).length);
  expect(await marks()).toBe(1);
  await page.reload();
  await expect(section(page, 'Previsto e real')).toContainText('a diferença média foi');

  await page.goto('#/ajustes');
  await button(page, 'Sair').click();
  await expect(page.getByRole('button', { name: 'Entrar com Google' })).toBeVisible();
  expect(await marks()).toBe(0);
});

test('ajustes de sono: valem na hora, são explicados e podem ser desfeitos', async ({ page }) => {
  await register(page, undefined, day(-180));
  await seedSleeps(page, history());
  await page.goto('#/ajustes/sono');
  await expectUsable(page);
  await choose(page, 'Tempo acordado', 'Definir');
  await choose(page, 'Sonecas por dia', 'Definir');
  await choose(page, 'Período da noite', 'Definir');
  await page.getByLabel('Mínimo (min)').fill('200');
  await page.getByLabel('Máximo (min)').fill('100');
  await page.getByLabel('Começa').fill('10:00');
  await button(page, 'Salvar').click();
  await expect(page.getByText('O máximo precisa ser maior')).toBeVisible();
  await expect(page.getByText('Escolha entre 17:00 e 23:00.')).toBeVisible();
  await expectUsable(page);

  await page.getByLabel('Máximo (min)').fill('240');
  await page.getByLabel('Começa').fill('20:00');
  await button(page, 'Salvar').click();
  await expect(page.getByText('Ajustes de sono salvos')).toBeVisible();
  await page.goto('#/sono');
  await expect(section(page, 'Por que este horário?')).toContainText(
    'Sua família definiu 3 h 20 min a 4 h acordado.',
  );
  await page.reload();
  await expect(section(page, 'Por que este horário?')).toContainText('Sua família definiu');

  await page.goto('#/ajustes/sono');
  await button(page, 'Voltar tudo ao automático').click();
  await expect(button(page, 'Voltar tudo ao automático')).toBeHidden();
  await page.goto('#/sono');
  await expect(section(page, 'Por que este horário?')).toContainText('a referência é ficar');
});
