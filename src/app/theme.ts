import { useSyncExternalStore } from 'react';

export const THEMES = ['system', 'light', 'dark', 'night'] as const;
export type Theme = (typeof THEMES)[number];

/** Repetida em public/theme-init.js, que roda antes da aplicação. */
export const THEME_KEY = 'baby-care:theme';

/** Durante o sono da noite a tela escurece sozinha, sem mudar a preferência gravada. */
let preference: Theme | null = null;

const listeners = new Set<() => void>();

export function readTheme(): Theme {
  if (preference) return preference;
  const value = document.documentElement.dataset.theme;
  return THEMES.find((theme) => theme === value) ?? 'system';
}

/** A barra do navegador acompanha o fundo da tela. */
export function syncBrowserColor() {
  const color = getComputedStyle(document.body).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

function apply(theme: Theme) {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  syncBrowserColor();
}

export function setNightMode(on: boolean) {
  if (on === (preference !== null)) return;
  if (on) {
    preference = readTheme();
    apply('night');
  } else {
    const previous = preference ?? 'system';
    preference = null;
    apply(previous);
  }
}

/** Uma escolha manual prevalece sobre o modo noite. */
export function setTheme(theme: Theme) {
  preference = null;
  apply(theme);
  try {
    if (theme === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sem armazenamento, o tema vale só para esta visita.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useTheme = () => useSyncExternalStore(subscribe, readTheme);
