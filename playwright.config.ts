import { defineConfig } from '@playwright/test';

const SITE = process.env.E2E_BASE_URL ?? 'http://localhost:4173/Baby-Care/';
const APP = 'http://localhost:4174/Baby-Care/';
const phone = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true };
const desktop = { viewport: { width: 1280, height: 800 } };

// "site": build de produção, sem login. "app": build ligado aos emuladores, com login de verdade.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  // Cada navegador usa cerca de 500 MB.
  workers: process.env.CI ? 3 : 2,
  retries: process.env.CI ? 1 : 0,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', trace: 'on-first-retry' },
  projects: [
    { name: 'site-celular', testMatch: 'site.spec.ts', use: { ...phone, baseURL: SITE } },
    { name: 'site-desktop', testMatch: 'site.spec.ts', use: { ...desktop, baseURL: SITE } },
    {
      name: 'app-celular',
      testMatch: ['app.spec.ts', 'records.spec.ts', 'family.spec.ts'],
      use: { ...phone, baseURL: APP },
    },
    {
      name: 'app-desktop',
      testMatch: ['app.spec.ts', 'records.spec.ts', 'family.spec.ts'],
      use: { ...desktop, baseURL: APP },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? []
    : [
        { command: 'npm run preview', url: SITE },
        {
          command: 'npx vite preview --mode e2e --outDir dist-e2e --port 4174 --strictPort',
          url: APP,
        },
      ],
});
