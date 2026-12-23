import { useSyncExternalStore } from 'react';

export const THEMES = ['system', 'light', 'dark', 'night'] as const;
export type Theme = (typeof THEMES)[number];

/** Repetida em public/theme-init.js, que roda antes da aplicação. */
export const THEME_KEY = 'baby-care:theme';

const listeners = new Set<() => void>();

export function readTheme(): Theme {
  const value = document.documentElement.dataset.theme;
  return THEMES.find((theme) => theme === value) ?? 'system';
}

/** A barra do navegador acompanha o fundo da tela. */
export function syncBrowserColor() {
  const color = getComputedStyle(document.body).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

export function setTheme(theme: Theme) {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sem armazenamento, o tema vale só para esta visita.
  }
  syncBrowserColor();
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useTheme = () => useSyncExternalStore(subscribe, readTheme);
