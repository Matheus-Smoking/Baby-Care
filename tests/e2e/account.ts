import type { Page } from '@playwright/test';
import { expect, expectUsable, test } from './support';

export { expect, expectUsable, test };

const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/demo-baby-care/databases/(default)/documents';
export const day = (offset: number) =>
  new Date(Date.now() - 3 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10);

let counter = 0;
export const newEmail = () => `teste-${process.pid}-${Date.now()}-${counter++}@example.com`;

/** Faz o que o dono do projeto faria no console. */
export async function allow(email: string) {
  const response = await fetch(`${FIRESTORE}/access/${email}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { enabled: { booleanValue: true } } }),
  });
  expect(response.ok).toBe(true);
}

export async function signIn(page: Page, email: string, isNew = true) {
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

export async function register(page: Page, email = newEmail(), birthDate = day(-45)) {
  await allow(email);
  await page.goto('');
  await signIn(page, email);
  await page.getByLabel('Nome ou apelido').fill('Bebê Exemplo');
  await page.getByLabel('Data de nascimento').fill(birthDate);
  await page.getByText('Sou responsável pela criança').click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await expect(page.getByRole('heading', { name: 'Bebê Exemplo' })).toBeVisible();
  return email;
}

export const firestoreDatabases = (page: Page) =>
  page.evaluate(async () =>
    (await indexedDB.databases()).map((d) => d.name).filter((n) => n?.startsWith('firestore')),
  );

export const nav = (page: Page, name: string) =>
  page.getByRole('navigation').getByRole('link', { name }).click();

/** Grava, por fora do aplicativo, um cronômetro que ele não sabe interpretar. */
export async function breakTimer(page: Page) {
  const headers = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
  const uid = await page.evaluate(() => localStorage.getItem('baby-care:cache-owner'));
  const user = (await (await fetch(`${FIRESTORE}/users/${uid}`, { headers })).json()) as {
    fields: Record<'activeFamilyId' | 'activeChildId', { stringValue: string }>;
  };
  const { activeFamilyId, activeChildId } = user.fields;
  const path = `families/${activeFamilyId.stringValue}/children/${activeChildId.stringValue}/timers/sleep`;
  const past = { timestampValue: new Date(Date.now() - 60_000).toISOString() };
  const response = await fetch(`${FIRESTORE}/${path}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      fields: {
        eventId: { stringValue: 'a'.repeat(20) },
        active: { booleanValue: true },
        startAt: past,
        timeZone: { stringValue: 'America/Sao_Paulo' },
        data: {
          mapValue: {
            fields: {
              kind: { stringValue: 'nap' },
              kindSource: { stringValue: 'auto' },
              wakings: { mapValue: { fields: { x: { integerValue: '1' } } } },
            },
          },
        },
        createdBy: { stringValue: uid },
        createdAt: past,
        updatedBy: { stringValue: uid },
        updatedAt: past,
        schemaVersion: { integerValue: '1' },
      },
    }),
  });
  expect(response.ok).toBe(true);
}

type Fields = Record<string, { stringValue?: string; timestampValue?: string }>;
const admin = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };

/** Lê sem passar pelas regras. `null` se o documento não existe. */
export async function adminGet(path: string) {
  const response = await fetch(`${FIRESTORE}/${path}`, { headers: admin });
  if (response.status === 404) return null;
  expect(response.ok).toBe(true);
  return (await response.json()) as { fields: Fields };
}

/** Simula uma mudança que ficou pela metade em outro aparelho. */
export async function adminPatchFamily(page: Page, fields: Fields) {
  const uid = await page.evaluate(() => localStorage.getItem('baby-care:cache-owner'));
  const familyId = (await adminGet(`users/${uid}`))?.fields.activeFamilyId?.stringValue;
  const mask = Object.keys(fields)
    .map((name) => `updateMask.fieldPaths=${name}`)
    .join('&');
  const response = await fetch(`${FIRESTORE}/families/${familyId}?${mask}`, {
    method: 'PATCH',
    headers: admin,
    body: JSON.stringify({ fields }),
  });
  expect(response.ok).toBe(true);
}

/** Grava sonos já encerrados sem passar pelas regras, como se tivessem sido registrados antes. */
export async function seedSleeps(
  page: Page,
  sleeps: { startAt: number; endAt: number; kind: 'nap' | 'night' }[],
) {
  const uid = await page.evaluate(() => localStorage.getItem('baby-care:cache-owner'));
  const user = (await adminGet(`users/${uid}`))?.fields;
  const parent = `families/${user?.activeFamilyId?.stringValue}/children/${user?.activeChildId?.stringValue}`;
  const root = FIRESTORE.slice(FIRESTORE.indexOf('projects/'));
  const time = (at: number) => ({ timestampValue: new Date(at).toISOString() });
  const text = (value: string | null) => ({ stringValue: value });
  const response = await fetch(`${FIRESTORE}:commit`, {
    method: 'POST',
    headers: admin,
    body: JSON.stringify({
      writes: sleeps.map(({ startAt, endAt, kind }, i) => ({
        update: {
          name: `${root}/${parent}/events/${String(i).padStart(20, 'h')}`,
          fields: {
            type: text('sleep'),
            startAt: time(startAt),
            endAt: time(endAt),
            timeZone: text('America/Sao_Paulo'),
            note: { nullValue: null },
            data: {
              mapValue: {
                fields: {
                  kind: text(kind),
                  kindSource: text('auto'),
                  wakings: { mapValue: { fields: {} } },
                },
              },
            },
            createdBy: text(uid),
            createdAt: time(startAt),
            updatedBy: text(uid),
            updatedAt: time(startAt),
            schemaVersion: { integerValue: '1' },
          },
        },
      })),
    }),
  });
  expect(response.ok).toBe(true);
}
