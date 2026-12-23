import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { segmentLength } from './day-ring';
import { ConfirmDialog } from './dialog';
import { TextField } from './field';
import { SegmentedControl } from './segmented-control';
import { Stepper } from './stepper';
import { formatClock, Timer } from './timer';
import { TOAST_MS, TOAST_WITH_ACTION_MS, ToastProvider, useToast } from './toast';

afterEach(() => vi.useRealTimers());

describe('Stepper', () => {
  function Example({ initial = 90 }: { initial?: number }) {
    const [value, setValue] = useState(initial);
    return (
      <Stepper
        label="Volume"
        unit="ml"
        min={0}
        max={100}
        step={10}
        value={value}
        onChange={setValue}
      />
    );
  }
  const input = () => screen.getByLabelText('Volume (ml)');

  test('soma, para no limite e desativa o botão', async () => {
    render(<Example />);
    await userEvent.click(screen.getByRole('button', { name: 'Aumentar 10 ml' }));
    expect(input()).toHaveValue('100');
    expect(screen.getByRole('button', { name: 'Aumentar 10 ml' })).toBeDisabled();
  });

  test('valor digitado é limitado à faixa ao sair do campo', async () => {
    render(<Example />);
    await userEvent.clear(input());
    await userEvent.type(input(), '999');
    await userEvent.tab();
    expect(input()).toHaveValue('100');
  });

  test('campo apagado volta ao valor anterior', async () => {
    render(<Example initial={40} />);
    await userEvent.clear(input());
    await userEvent.tab();
    expect(input()).toHaveValue('40');
  });

  test('digitar e tocar em + usa o valor digitado', async () => {
    render(<Example initial={40} />);
    await userEvent.clear(input());
    await userEvent.type(input(), '60');
    await userEvent.click(screen.getByRole('button', { name: 'Aumentar 10 ml' }));
    expect(input()).toHaveValue('70');
  });
});

describe('Timer', () => {
  test.each([
    [0, '00:00'],
    [59, '00:59'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [36_061, '10:01:01'],
    [-5, '00:00'],
  ])('%i s vira %s', (seconds, text) => expect(formatClock(seconds)).toBe(text));

  test('deriva do início e acompanha o relógio', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    render(<Timer startAt={1_000_000 - 65_000} label="Sono" />);
    expect(screen.getByRole('timer')).toHaveTextContent('01:05');
    act(() => void vi.advanceTimersByTime(3000));
    expect(screen.getByRole('timer')).toHaveTextContent('01:08');
  });

  test('para com a tela oculta e volta com o tempo certo', () => {
    vi.useFakeTimers({ now: 1_000_000 });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    const { unmount } = render(<Timer startAt={1_000_000} label="Sono" />);
    hidden.mockReturnValue(true);
    act(() => void fireEvent(document, new Event('visibilitychange')));
    expect(vi.getTimerCount()).toBe(0);
    act(() => void vi.advanceTimersByTime(600_000));
    hidden.mockReturnValue(false);
    act(() => void fireEvent(document, new Event('visibilitychange')));
    expect(screen.getByRole('timer')).toHaveTextContent('10:00');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

test('DayRing mede trecho que cruza a meia-noite', () => {
  expect(segmentLength({ start: 1200, end: 360 })).toBe(600);
  expect(segmentLength({ start: 540, end: 630 })).toBe(90);
});

test('SegmentedControl troca pelo teclado', async () => {
  const onChange = vi.fn();
  render(
    <SegmentedControl
      label="Lado"
      value="a"
      onChange={onChange}
      options={[
        { value: 'a', label: 'Esquerdo' },
        { value: 'b', label: 'Direito' },
      ]}
    />,
  );
  await userEvent.tab();
  await userEvent.keyboard('{ArrowRight}');
  expect(onChange).toHaveBeenCalledWith('b');
});

test('Field liga a mensagem de erro ao campo', () => {
  render(<TextField label="Nota" value="" onChange={() => undefined} error="Muito longo" />);
  expect(screen.getByLabelText('Nota')).toBeInvalid();
  expect(screen.getByLabelText('Nota')).toHaveAccessibleDescription('Muito longo');
});

test('ConfirmDialog só confirma no botão de confirmar', async () => {
  const onConfirm = vi.fn();
  const onOpenChange = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Excluir?"
      description="Some da lista."
      confirmLabel="Excluir"
      onConfirm={onConfirm}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onConfirm).not.toHaveBeenCalled();
  expect(onOpenChange).toHaveBeenCalledWith(false);
  await userEvent.click(screen.getByRole('button', { name: 'Excluir' }));
  expect(onConfirm).toHaveBeenCalledOnce();
});

describe('Toast', () => {
  const undo = vi.fn();
  function Buttons() {
    const toast = useToast();
    return (
      <>
        <button onClick={() => toast({ message: 'Salvo' })}>simples</button>
        <button
          onClick={() =>
            toast({ message: 'Excluído', action: { label: 'Desfazer', onClick: undo } })
          }
        >
          ação
        </button>
      </>
    );
  }
  const setup = () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Buttons />
      </ToastProvider>,
    );
  };

  test('some sozinho e um novo aviso reinicia o prazo', () => {
    setup();
    fireEvent.click(screen.getByText('simples'));
    act(() => void vi.advanceTimersByTime(TOAST_MS - 1));
    fireEvent.click(screen.getByText('simples'));
    act(() => void vi.advanceTimersByTime(TOAST_MS - 1));
    expect(screen.getByRole('status')).toHaveTextContent('Salvo');
    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  test('ação executa uma vez e fecha; dura mais que o aviso simples', () => {
    setup();
    fireEvent.click(screen.getByText('ação'));
    act(() => void vi.advanceTimersByTime(TOAST_WITH_ACTION_MS - 1));
    fireEvent.click(screen.getByText('Desfazer'));
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});
