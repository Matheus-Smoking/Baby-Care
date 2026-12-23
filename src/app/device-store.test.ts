import { beforeEach, expect, test } from 'vitest';
import { z } from 'zod';
import { clearStored, parseStored, readStored, writeStored } from './device-store';

const schema = z.array(z.string());
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

test('guarda e lê de volta', () => {
  writeStored('lista', ['a']);
  expect(parseStored(readStored('lista'), schema, [])).toEqual(['a']);
});

test('valor ausente, corrompido ou de outro formato volta ao padrão', () => {
  expect(parseStored(null, schema, ['padrão'])).toEqual(['padrão']);
  expect(parseStored('{', schema, ['padrão'])).toEqual(['padrão']);
  expect(parseStored('{"a":1}', schema, ['padrão'])).toEqual(['padrão']);
});

test('limpar apaga só as preferências do aplicativo', () => {
  writeStored('a', 1);
  writeStored('b:crianca', 2);
  localStorage.setItem('baby-care:theme', 'dark');
  clearStored();
  expect(Object.keys(localStorage)).toEqual(['baby-care:theme']);
});

test('em aparelho compartilhado, nada fica depois de fechar o navegador', () => {
  sessionStorage.setItem('baby-care:shared-device', '1');
  writeStored('a', 1);
  expect(localStorage).toHaveLength(0);
  expect(readStored('a')).toBe('1');
  clearStored();
  expect(readStored('a')).toBeNull();
});
