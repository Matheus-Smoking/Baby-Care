import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { day, expect, expectUsable, nav, register, seedSleeps, test } from './account';

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const sheet = (page: Page) => page.getByRole('dialog');
const at = (date: string, clock: string) => Date.parse(`${date}T${clock}:00-03:00`);
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const image = { name: 'foto.png', mimeType: 'image/png', buffer: PIXEL };
const open = async (page: Page, link: string) => {
  await nav(page, 'Bebê');
  await page.getByRole('link', { name: link, exact: true }).click();
  await expect(page.getByRole('heading', { name: link, level: 1 })).toBeVisible();
};

test('histórico: acha um registro de 6 meses atrás em até 4 interações e mostra a noite inteira', async ({
  page,
}) => {
  await register(page, undefined, day(-250));
  const old = day(-180);
  await seedSleeps(page, [
    { startAt: at(old, '20:00'), endAt: at(day(-179), '06:10'), kind: 'night' },
    { startAt: at(old, '13:00'), endAt: at(old, '14:00'), kind: 'nap' },
  ]);
  await nav(page, 'Histórico');
  await page.getByLabel('Ir para a data').fill(old);
  await expect(page.getByText('termina no dia seguinte')).toBeVisible();
  await expect(page.getByText(/^dormiu 5 h/i)).toBeVisible();
  await expectUsable(page);

  await button(page, 'Próximo período').click();
  await expect(page.getByText('começou no dia anterior')).toBeVisible();
  await expect(page.getByText(/^dormiu 6 h 10 min/i)).toBeVisible();

  await page.getByText('Mês', { exact: true }).click();
  await expect(page.getByRole('button', { name: /, 1 registro$/ }).first()).toBeVisible();
  await expectUsable(page);
  await button(page, 'Mamadeira').click();
  await expect(page.getByText('Nenhum registro neste período')).toBeVisible();
  expect(page.url()).toMatch(/ver=mes&data=\d{4}-\d{2}-\d{2}&tipos=bottle$/);
  await page.reload();
  await expect(button(page, 'Mamadeira')).toHaveAttribute('aria-pressed', 'true');
  await button(page, 'Tudo').click();

  // Editar abre por cima e volta para o mesmo período.
  await page.getByRole('button', { name: /13:00/ }).click();
  await sheet(page).getByLabel('Observação (opcional)').fill('no colo');
  await button(page, 'Salvar').click();
  await expect(page.getByText(/no colo/)).toBeVisible();
  expect(page.url()).toContain('ver=mes');
});

test('relatórios: os números são os mesmos da tela Sono, do histórico e da tabela', async ({
  page,
}) => {
  await register(page, undefined, day(-200));
  await seedSleeps(
    page,
    [1, 2, 3, 9].map((ago) => ({
      startAt: at(day(-ago), '10:00'),
      endAt: at(day(-ago), `1${ago === 1 ? 3 : 1}:00`),
      kind: 'nap' as const,
    })),
  );
  await page.reload();
  await page.goto('#/sono');
  // 3 h, 1 h e 1 h em três dias com registro.
  await expect(section(page, 'Últimos 7 dias')).toContainText('1 h 40 min');
  await open(page, 'Relatórios');
  const row = page.getByRole('row', { name: /^Sono por dia/ });
  await expect(row).toContainText('1 h 40 min');
  await expect(row).toContainText('1 h');
  await expect(section(page, 'Sono')).toContainText('Registros em 3 de 7 dias');
  await expect(section(page, 'Fraldas')).toContainText('Sem registro');
  await expectUsable(page);
  await section(page, 'Sono').getByText('Ver em tabela').click();
  await expect(section(page, 'Sono').getByRole('cell', { name: '3 h', exact: true })).toBeVisible();
  await page.getByText('30 dias', { exact: true }).click();
  await expect(section(page, 'Sono')).toContainText('Registros em 4 de 30 dias');
  expect(page.url()).toContain('dias=30');

  await page.goto(`#/historico?ver=dia&data=${day(-1)}`);
  await expect(page.getByText(/^dormiu 3 h/i)).toBeVisible();
});

test('crescimento: só medidas sem o sexo; com ele, percentil e curva com fonte', async ({
  page,
}) => {
  await register(page, undefined, day(-91));
  await open(page, 'Crescimento');
  await expect(page.getByText('Nenhuma medida ainda')).toBeVisible();
  await button(page, 'Registrar medidas').click();
  await button(page, 'Salvar').click();
  await expect(page.getByText('Preencha pelo menos uma medida.')).toBeVisible();
  await sheet(page).getByLabel('Peso (kg)').fill('6400');
  await button(page, 'Salvar').click();
  await expect(page.getByText('Informe um valor entre 0,3 e 40 kg.')).toBeVisible();
  await sheet(page).getByLabel('Peso (kg)').fill('6,4');
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByText('6,4 kg').first()).toBeVisible();
  await expect(page.getByText(/^Percentil/)).toHaveCount(0);

  await page.getByRole('main').getByRole('link', { name: 'perfil' }).click();
  await page.getByText('Menino', { exact: true }).click();
  await button(page, 'Salvar').click();
  await open(page, 'Crescimento');
  await expect(page.getByText(/^Percentil 5\d/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'OMS, 2006, publicada pelo CDC' })).toBeVisible();
  await expectUsable(page);

  // Valor improvável pede confirmação, sem impedir.
  await button(page, 'Registrar medidas').click();
  await sheet(page).getByLabel('Peso (kg)').fill('16');
  await button(page, 'Salvar').click();
  await expect(sheet(page).getByText(/A diferença para a medida anterior é grande/)).toBeVisible();
  await button(page, 'Salvar mesmo assim').click();
  await expect(page.getByText('16 kg').first()).toBeVisible();
  await button(page, 'Desfazer').click();
  await expect(page.getByText('16 kg')).toHaveCount(0);
});

test('marcos: marca com foto, edita, cria um da família, desfaz e leva para o backup', async ({
  page,
}) => {
  await register(page, undefined, day(-150));
  await open(page, 'Marcos e conquistas');
  await expect(page.getByRole('link', { name: /^Caderneta da Criança/ })).toBeVisible();
  await expectUsable(page);
  await page.getByRole('button', { name: /^Rola/ }).click();
  await sheet(page).getByLabel('Quando').fill(day(-200));
  await button(page, 'Salvar').click();
  await expect(page.getByText('A data é anterior ao nascimento.')).toBeVisible();
  await sheet(page).getByLabel('Quando').fill(day(-3));
  await sheet(page).getByLabel('Foto (opcional)').setInputFiles(image);
  await expect(sheet(page).getByRole('img', { name: 'Foto (opcional)' })).toBeVisible();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /^Rola.*Com foto.*Registrado/s })).toBeVisible();

  await button(page, 'Adicionar conquista').click();
  await sheet(page).getByLabel('O que aconteceu').fill('Primeira viagem');
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /^Primeira viagem/ })).toBeVisible();
  await button(page, 'Desfazer').click();
  await expect(page.getByRole('button', { name: /^Primeira viagem/ })).toHaveCount(0);

  await page.goto('#/ajustes/dados');
  const download = page.waitForEvent('download');
  await button(page, 'Baixar backup').click();
  const backup = await readFile(await (await download).path(), 'utf8');
  expect(backup).toContain('"m-rola": "data:image/jpeg;base64,');

  await open(page, 'Marcos e conquistas');
  await page.getByRole('button', { name: /^Rola/ }).click();
  await button(page, 'Apagar este registro').click();
  await expect(page.getByRole('button', { name: /^Rola.*Registrar$/s })).toBeVisible();
  await button(page, 'Desfazer').click();
  await page.getByRole('button', { name: /^Rola.*Com foto/s }).click();
  await expect(sheet(page).getByRole('img', { name: 'Foto (opcional)' })).toBeVisible();
});

test('refeição: conta alimentos, avisa antes dos 6 meses e orienta em sinal grave', async ({
  page,
}) => {
  await register(page, undefined, day(-120));
  await button(page, 'Refeição').click();
  await expect(sheet(page).getByText(/converse com o pediatra/)).toBeVisible();
  await sheet(page).getByLabel('Alimento 1', { exact: true }).fill('Banana');
  await button(page, 'Outro alimento').click();
  await sheet(page).getByLabel('Alimento 2', { exact: true }).fill('Ovo cozido');
  await sheet(page).getByLabel('Aceitação do alimento 2 (opcional)').selectOption('liked');
  await sheet(page).getByText('Percebeu algum sintoma?').click();
  await sheet(page).getByLabel('Manchas ou coceira na pele').check();
  await expect(sheet(page).getByText(/ligue 192/)).toHaveCount(0);
  await sheet(page).getByLabel('Dificuldade para respirar').check();
  await expect(sheet(page).getByText(/ligue 192/)).toBeVisible();
  await expectUsable(page);
  await sheet(page).getByLabel('Dificuldade para respirar').uncheck();
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /Banana, Ovo cozido/ })).toBeVisible();

  await open(page, 'Alimentos');
  await button(page, 'Registrar refeição').click();
  await sheet(page).getByLabel('Alimento 1', { exact: true }).fill('bananas');
  await button(page, 'Salvar').click();
  const foods = section(page, '2 alimentos provados');
  await expect(foods.getByRole('listitem').filter({ hasText: 'bananas' })).toContainText('2 vezes');
  const allergens = section(page, 'Alimentos que mais causam alergia');
  await expect(allergens.getByRole('listitem').filter({ hasText: 'Ovo cozido' })).toContainText(
    '1 refeição com sintoma',
  );
  await expectUsable(page);
});

test('saúde: alerta de temperatura, última dose à vista e confirmação antes de repetir', async ({
  page,
}) => {
  await register(page, undefined, day(-45));
  await button(page, 'Temperatura').click();
  await sheet(page).getByLabel('Temperatura (°C)').fill('38');
  await expect(sheet(page).getByText('Procure atendimento médico.')).toHaveCount(0);
  await sheet(page).getByLabel('Temperatura (°C)').fill('38,1');
  await expect(sheet(page).getByText('Procure atendimento médico.')).toBeVisible();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(page.getByRole('button', { name: /38,1 °C/ })).toBeVisible();

  const give = async (name: string) => {
    await button(page, 'Remédio').click();
    await sheet(page).getByLabel('Nome do remédio').fill(name);
    await sheet(page).getByLabel('Quantidade dada').fill('2,5');
  };
  await give('Remédio Exemplo');
  await button(page, 'Salvar').click();
  await expect(page.getByText('Escolha a unidade.')).toBeVisible();
  await sheet(page).getByText('ml', { exact: true }).click();
  await expectUsable(page);
  await button(page, 'Salvar').click();
  await expect(sheet(page)).toHaveCount(0);

  await give('remedio exemplo');
  await expect(sheet(page).getByText(/^Última dose/)).toContainText('2,5 ml');
  await sheet(page).getByText('ml', { exact: true }).click();
  await button(page, 'Salvar').click();
  await expect(sheet(page).getByText(/Confirme que não é uma dose repetida/)).toBeVisible();
  await expectUsable(page);
  await button(page, 'Salvar mesmo assim').click();
  await expect(page.getByText(/^Possível dose repetida/)).toBeVisible();

  await open(page, 'Saúde');
  await expect(page.getByText(/^Possível dose repetida/)).toBeVisible();
  await expect(section(page, 'Remédios').getByRole('listitem')).toHaveCount(2);
  await expect(section(page, 'Temperaturas').getByRole('listitem')).toHaveCount(1);
  await expectUsable(page);
});
