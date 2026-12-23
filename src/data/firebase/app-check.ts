import { app } from './app';

/** Só liga quando a chave existe (docs/SETUP.md, passo 7). Falhar aqui não impede o uso. */
export async function startAppCheck() {
  const key: unknown = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
  if (typeof key !== 'string' || key === '') return;
  try {
    const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await import('firebase/app-check');
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(key),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn('App Check não iniciou:', error);
  }
}
