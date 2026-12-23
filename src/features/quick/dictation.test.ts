import { afterEach, expect, test, vi } from 'vitest';
import { dictate, dictationSupported } from './dictation';

class FakeRecognition {
  static last: FakeRecognition;
  lang = '';
  interimResults = false;
  onresult: ((event: unknown) => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
}
const begin = () => {
  vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
  const handlers = { onText: vi.fn(), onEnd: vi.fn() };
  const stop = dictate(handlers);
  return { ...handlers, stop, session: FakeRecognition.last };
};
afterEach(() => vi.unstubAllGlobals());

test('sem suporte, avisa em vez de quebrar', () => {
  expect(dictationSupported()).toBe(false);
  const onEnd = vi.fn();
  dictate({ onText: vi.fn(), onEnd });
  expect(onEnd).toHaveBeenCalledWith('Este navegador não tem ditado.');
});

test('entrega o texto em português e para quando pedido', () => {
  const { session, onText, onEnd, stop } = begin();
  expect(session.lang).toBe('pt-BR');
  session.onresult?.({ results: [[{ transcript: 'mamadeira' }], [{ transcript: '90 ml' }]] });
  expect(onText).toHaveBeenCalledWith('mamadeira 90 ml');
  stop();
  expect(session.abort).toHaveBeenCalled();
  session.onerror?.({ error: 'aborted' });
  session.onend?.();
  expect(onEnd).toHaveBeenCalledWith(null);
});

test('microfone negado explica a saída', () => {
  const { session, onEnd } = begin();
  session.onerror?.({ error: 'not-allowed' });
  session.onend?.();
  expect(onEnd).toHaveBeenCalledWith(expect.stringContaining('microfone não foi liberado'));
});
