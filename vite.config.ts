import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

const BASE = '/Baby-Care/';

/** Formato esperado: pega variável vazia ou preenchida com o nome do campo. */
const REQUIRED = {
  VITE_FIREBASE_API_KEY: /^(AIza[\w-]{35}|demo-key)$/,
  VITE_FIREBASE_AUTH_DOMAIN: /^[\w-]+(\.[\w-]+)+$/,
  VITE_FIREBASE_PROJECT_ID: /^[a-z][a-z0-9-]{5,29}$/,
  VITE_FIREBASE_APP_ID: /^(\d+:\d+:web:[0-9a-f]+|demo-app)$/,
};
const EMULATORS = ' http://127.0.0.1:9099 http://127.0.0.1:8080';

/** O GitHub Pages não permite cabeçalhos próprios, então a CSP vai em <meta>, só no build. */
const csp = (authDomain: string, emulators: string, appCheck: boolean) =>
  [
    "default-src 'self'",
    // O login do Firebase carrega o script de comunicação com o popup do Google.
    `script-src 'self' https://apis.google.com${appCheck ? ' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/' : ''}`,
    // Radix injeta uma folha de estilo ao travar a rolagem atrás dos painéis.
    "style-src 'self' 'unsafe-inline'",
    // O Firestore testa a conexão com esta imagem de 1 pixel do Google (também em connect-src).
    "img-src 'self' data: https://www.google.com/images/cleardot.gif",
    "font-src 'self'",
    `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://apis.google.com https://www.google.com/images/cleardot.gif${appCheck ? ' https://content-firebaseappcheck.googleapis.com https://www.google.com/recaptcha/' : ''}${emulators}`,
    `frame-src https://${authDomain}${appCheck ? ' https://www.google.com/recaptcha/' : ''}${emulators}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');

const cspPlugin = (content: string): Plugin => ({
  name: 'baby-care-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const missing = Object.entries(REQUIRED)
    .filter(([name, format]) => !format.test(env[name] ?? ''))
    .map(([name]) => name);
  if (command === 'build' && missing.length > 0) {
    throw new Error(
      `Variáveis do Firebase ausentes ou inválidas: ${missing.join(', ')}. Veja docs/SETUP.md.`,
    );
  }
  const recaptcha = env.VITE_RECAPTCHA_SITE_KEY ?? '';
  if (recaptcha && !/^[\w-]{40}$/.test(recaptcha)) {
    throw new Error('VITE_RECAPTCHA_SITE_KEY inválida. Veja docs/SETUP.md.');
  }
  const emulators = env.VITE_EMULATORS === 'true';
  if (emulators && mode === 'production') throw new Error('Emulador não pode ir para produção.');
  if (emulators && !env.VITE_FIREBASE_PROJECT_ID?.startsWith('demo-')) {
    throw new Error('O emulador só pode usar projeto "demo-".');
  }

  return {
    base: BASE,
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __APP_COMMIT__: JSON.stringify((process.env.GITHUB_SHA ?? 'local').slice(0, 7)),
    },
    plugins: [
      react(),
      tailwindcss(),
      cspPlugin(
        csp(env.VITE_FIREBASE_AUTH_DOMAIN ?? '', emulators ? EMULATORS : '', recaptcha !== ''),
      ),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        manifest: {
          id: BASE,
          name: 'Baby Care',
          short_name: 'Baby Care',
          description: 'Sono, alimentação e rotina do bebê.',
          lang: 'pt-BR',
          display: 'standalone',
          start_url: BASE,
          scope: BASE,
          background_color: '#f3f6f4',
          theme_color: '#f3f6f4',
          // Abrem o formulário: nada é gravado sem a pessoa salvar.
          shortcuts: [
            { name: 'Mamadeira', url: `${BASE}#/novo/mamadeira` },
            { name: 'Peito', url: `${BASE}#/novo/peito` },
            { name: 'Fralda', url: `${BASE}#/novo/fralda` },
            { name: 'Escrever o que aconteceu', url: `${BASE}#/novo/texto` },
          ].map((shortcut) => ({
            ...shortcut,
            icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }],
          })),
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: 'icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          cleanupOutdatedCaches: true,
          importScripts: ['notification-click.js'],
        },
      }),
    ],
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}', 'tests/unit/**/*.test.ts'],
      setupFiles: ['./tests/setup/vitest.ts'],
      restoreMocks: true,
    },
  };
});
