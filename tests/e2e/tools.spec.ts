import type { Page } from '@playwright/test';
import { day, expect, expectUsable, nav, register, seedSleeps, test } from './account';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const sheet = (page: Page) => page.getByRole('dialog');
const heading = (page: Page, name: string) =>
  expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();

test('texto rápido: pergunta na dúvida e só salva depois de conferir', async ({ page }) => {
  await register(page);
  await button(page, 'Escrever o que aconteceu').click();
  const field = sheet(page).getByLabel('Um registro por vez');
  await field.fill('mamou');
  await field.press('Enter');
  await expect(sheet(page).getByText('Foi no peito ou na mamadeira?')).toBeVisible();
  await expectUsable(page);

  await field.fill('mamadeira de 90 ml de fórmula rapidinho');
  await button(page, 'Conferir').click();
  await expect(sheet(page)).toContainText('Entendi como mamadeira');
  await expect(sheet(page)).toContainText('horário de agora');
  await expect(sheet(page)).toContainText('Não usei: rapidinho');
  await expect(sheet(page).getByLabel('Quantidade (ml)')).toHaveValue('90');
  await expect(button(page, 'Excluir')).toBeHidden();
  await expectUsable(page);

  // Sair não grava, e avisa.
  await button(page, 'Fechar').click();
  await expect(page.getByText('Sair sem salvar?')).toBeVisible();
  await button(page, 'Continuar editando').click();
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /^Mamadeira.*90 ml/ })).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Mamadeira.*90 ml/ })).toHaveCount(1);
});

test('rotina: monta, ajusta sem sobrepor, salva e desfaz', async ({ page }) => {
  await register(page);
  await nav(page, 'Bebê');
  await page.getByRole('link', { name: 'Rotina do dia' }).click();
  await heading(page, 'Rotina do dia');
  await page.getByLabel('Acordar').fill('07:00');
  await page.getByLabel('Dormir à noite').fill('19:00');
  await page.getByLabel('Sonecas (por dia)').fill('2');
  await page.getByLabel('Sonecas (por dia)').blur();
  await button(page, 'Montar o dia').click();
  const plan = region(page, 'Plano do dia');
  await expect(plan).toContainText('10:20 a 11:20');
  await plan
    .getByRole('group', { name: /Soneca 1/ })
    .getByRole('button', { name: 'Mais longa' })
    .click();
  await expect(plan).toContainText('10:20 a 11:35');
  await expect(plan).toContainText('14:55 a 15:55');
  await expectUsable(page);
  await button(page, 'Salvar rotina').click();
  await expect(button(page, 'Apagar rotina')).toBeVisible();
  await page.reload();
  await expect(plan).toContainText('10:20 a 11:35');
  await button(page, 'Apagar rotina').click();
  await expect(plan).toBeHidden();
  await button(page, 'Desfazer').click();
  await expect(plan).toContainText('10:20 a 11:35');

  await page.getByLabel('Sonecas (por dia)').fill('6');
  await page.getByLabel('Duração de cada uma (min)').fill('240');
  await page.getByLabel('Duração de cada uma (min)').blur();
  await button(page, 'Montar o dia').click();
  await expect(page.getByRole('alert')).toContainText('Não cabe no dia');
});

test('plano de sono: para diante de sinal de saúde e mostra motivo e fonte', async ({ page }) => {
  await register(page, undefined, day(-250));
  await page.goto('#/plano');
  await heading(page, 'Plano de sono');
  await button(page, 'Noites mais tranquilas').click();
  await expect(button(page, 'Começar o plano')).toBeVisible();
  await page.getByLabel(/dificuldade para respirar/).check();
  await expect(page.getByRole('alert')).toContainText('ligue 192');
  await expect(button(page, 'Começar o plano')).toBeHidden();
  await page.getByLabel(/dificuldade para respirar/).uncheck();
  await page.getByLabel(/febre/).check();
  await expect(page.getByRole('alert')).toContainText('pediatra');
  await page.getByLabel(/febre/).uncheck();
  await button(page, 'Começar o plano').click();
  await expect(page.getByText(/^Começou em/)).toBeVisible();
  const first = page.getByRole('listitem').filter({ hasText: 'Confira o berço' });
  await expect(first).toContainText('Por quê:');
  await expect(first.getByRole('link', { name: 'CDC, sono seguro' })).toBeVisible();
  await first.getByRole('checkbox').click();
  await expect(first.getByRole('checkbox')).toBeChecked();
  await expectUsable(page);
  await page.reload();
  await expect(first.getByRole('checkbox')).toBeChecked();
});

test('contrações: começa, termina e entra na lista', async ({ page }) => {
  await register(page);
  await page.goto('#/contracoes');
  await button(page, 'Começou').click();
  await expect(button(page, 'Terminou')).toBeVisible();
  await page.waitForTimeout(1100);
  await button(page, 'Terminou').click();
  await expect(button(page, 'Começou')).toBeVisible();
  await expect(region(page, 'Contrações registradas')).toContainText('Primeira');
  await expectUsable(page);
  await button(page, 'Começou').click();
  await button(page, 'Terminou').click();
  await expect(page.getByRole('button', { name: /^Editar a das/ })).toHaveCount(2);
});

test('lembretes: ligam depois de uma ação, ficam no aparelho e geram calendário', async ({
  page,
}) => {
  await register(page);
  await nav(page, 'Ajustes');
  await page.getByRole('link', { name: 'Lembretes' }).click();
  await heading(page, 'Lembretes');
  await expect(page.getByText('Só avisam com o Baby Care aberto.')).toBeVisible();
  await expect(page.getByLabel('Próximo sono')).not.toBeChecked();
  await page.getByLabel('Próximo sono').check();
  await page.getByLabel('Próxima dose que você informou').check();
  await page.getByLabel('Não avisar em um horário').uncheck();
  await expectUsable(page);
  await page.reload();
  await expect(page.getByLabel('Próximo sono')).toBeChecked();
  await expect(page.getByLabel('Não avisar em um horário')).not.toBeChecked();

  await button(page, 'Baixar para o calendário').click();
  await expect(page.getByText('Escreva o lembrete e escolha o horário.')).toBeVisible();
  await page.getByLabel('Lembrete', { exact: true }).fill('Vitamina');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Baixar para o calendário').click(),
  ]);
  expect(file.suggestedFilename()).toBe('lembrete-baby-care.ics');
});

test('lembrete de remédio aparece uma vez, mesmo com duas abas', async ({ page, context }) => {
  await register(page);
  await page.goto('#/novo/remedio');
  await sheet(page).getByLabel('Nome do remédio').fill('Exemplo');
  await sheet(page).getByLabel('Quantidade dada').fill('1');
  await sheet(page).getByText('ml', { exact: true }).click();
  const local = (minutes: number) =>
    new Date(Date.now() - 3 * 3_600_000 + minutes * 60_000).toISOString().slice(0, 16);
  await sheet(page).getByLabel('Horário', { exact: true }).fill(local(-60));
  await sheet(page).getByLabel('Próximo horário (opcional)').fill(local(-1));
  await button(page, 'Salvar').click();
  await expect(sheet(page)).toBeHidden();
  await page.evaluate(() =>
    localStorage.setItem(
      'baby-care:pref:reminders',
      JSON.stringify({ sleep: false, feeding: false, medicine: true, lead: 10, quiet: null }),
    ),
  );
  const sent = () =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('baby-care:pref:reminders-sent') ?? '[]') as string[],
    );
  await page.reload();
  await expect(page.getByText('Horário de um remédio')).toBeVisible();
  expect(await sent()).toHaveLength(1);
  const other = await context.newPage();
  await other.goto('');
  await expect(other.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  await expect(other.getByText('Resumo de hoje')).toBeVisible();
  await expect(other.getByText('Horário de um remédio')).toBeHidden();
  expect(await sent()).toHaveLength(1);
});

test('sons: toca, continua em outra tela e para', async ({ page }) => {
  await register(page);
  await page.goto('#/sons');
  await heading(page, 'Sons para dormir');
  await button(page, 'Chuva').click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Chuva, até');
  await expectUsable(page);
  await nav(page, 'Início');
  await page.goBack();
  await expect(button(page, 'Chuva')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Parar').click();
  await expect(button(page, 'Parar')).toBeHidden();
});

test('relatório para consulta: escolhe seções e imprime sem os botões', async ({ page }) => {
  await register(page);
  await page.goto('#/consulta');
  const report = page.getByRole('article', { name: 'Relatório' });
  await expect(report).toContainText('Bebê Exemplo');
  await expect(report.getByRole('region', { name: 'Remédios' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Remédios' }).uncheck();
  await expect(report.getByRole('region', { name: 'Remédios' })).toBeHidden();
  await expectUsable(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation')).toBeHidden();
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(report).toBeVisible();
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/g)?.length).toBeLessThanOrEqual(2);
});

test('descobertas: aparece no início, leva aos registros e pode ser dispensada', async ({
  page,
}) => {
  await register(page);
  await page.goto('#/descobertas');
  await expect(page.getByText('Nenhuma mudança para mostrar')).toBeVisible();
  await seedSleeps(
    page,
    Array.from({ length: 14 }, (_, i) => {
      const startAt = Date.parse(`${day(-1 - i)}T13:00:00Z`);
      return { startAt, endAt: startAt + (i < 7 ? 40 : 90) * 60_000, kind: 'nap' as const };
    }),
  );
  await expect(async () => {
    await page.goto('');
    await page.reload();
    await expect(page.getByRole('link', { name: '1 mudança na rotina' })).toBeVisible({
      timeout: 3000,
    });
  }).toPass();
  await page.getByRole('link', { name: '1 mudança na rotina' }).click();
  const card = region(page, 'Sonecas mais curtas');
  await expect(card).toContainText('de 1 h 30 min para 40 min');
  await card.getByText('Ver os dias usados').click();
  await expectUsable(page);
  await card.getByRole('link').first().click();
  await heading(page, 'Histórico');
  await page.goBack();
  await button(page, 'Dispensar').click();
  await expect(card).toBeHidden();
  await page.reload();
  await expect(button(page, 'Mostrar as dispensadas')).toBeVisible();
  await expect(card).toBeHidden();
});

test('guias: abrem, têm fonte e funcionam sem internet', async ({ page, context, problems }) => {
  await register(page);
  await page.goto('#/guias');
  await expect(region(page, 'Sono seguro').getByRole('link')).toHaveCount(2);
  await expectUsable(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto('#/');
  await page.goto('#/guias');
  await expect(region(page, 'Sinais de sono')).toBeVisible();
  // Sem internet, só a falta de conexão pode aparecer no console.
  const expected = /ERR_INTERNET_DISCONNECTED|Could not reach Cloud Firestore/;
  problems.splice(0, problems.length, ...problems.filter((p) => !expected.test(p)));
});
