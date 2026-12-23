import { readFileSync } from 'node:fs';
import { beforeEach, expect, test, vi } from 'vitest';
import { readTheme, setNightMode, setTheme, THEME_KEY } from './theme';

beforeEach(() => setTheme('system'));

test('salva a escolha e a remove ao voltar para automático', () => {
  setTheme('night');
  expect(readTheme()).toBe('night');
  expect(localStorage.getItem(THEME_KEY)).toBe('night');
  setTheme('system');
  expect(readTheme()).toBe('system');
  expect(localStorage.getItem(THEME_KEY)).toBeNull();
});

test('valor desconhecido vira automático', () => {
  document.documentElement.dataset.theme = 'outro';
  expect(readTheme()).toBe('system');
});

test('armazenamento bloqueado não impede a troca', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('bloqueado');
  });
  setTheme('dark');
  expect(readTheme()).toBe('dark');
});

test('script inicial usa a mesma chave', () => {
  expect(readFileSync('public/theme-init.js', 'utf8')).toContain(`'${THEME_KEY}'`);
});

test('modo noite escurece sem mudar a preferência, e volta ao fim', () => {
  setTheme('light');
  setNightMode(true);
  setNightMode(true);
  expect(document.documentElement.dataset.theme).toBe('night');
  expect(readTheme()).toBe('light');
  expect(localStorage.getItem(THEME_KEY)).toBe('light');
  setNightMode(false);
  expect(document.documentElement.dataset.theme).toBe('light');
});

test('escolha manual prevalece sobre o modo noite', () => {
  setNightMode(true);
  setTheme('dark');
  setNightMode(false);
  expect(document.documentElement.dataset.theme).toBe('dark');
});
