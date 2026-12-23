import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { QuickSheet } from './quick-sheet';

afterEach(() => vi.unstubAllGlobals());

test('fechar a folha de qualquer jeito desliga o microfone', () => {
  const abort = vi.fn();
  vi.stubGlobal(
    'SpeechRecognition',
    class {
      start = vi.fn();
      abort = abort;
    },
  );
  const { unmount } = render(
    <QuickSheet
      parse={() => ({ ok: false, question: 'x' })}
      onUnderstood={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ditar' }));
  expect(abort).not.toHaveBeenCalled();
  unmount();
  expect(abort).toHaveBeenCalledTimes(1);
});
