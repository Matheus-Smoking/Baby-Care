import { useId } from 'react';
import { cx } from './tone';

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Muitas opções ou textos longos: duas por linha. */
  columns?: 2;
}

/** Rádios nativos: teclado e leitor de tela funcionam sem código extra. */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  columns,
}: SegmentedControlProps<T>) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <div className={cx('gap-1 rounded-2xl bg-sunken p-1', columns ? 'grid grid-cols-2' : 'flex')}>
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl px-2 text-center text-muted has-checked:bg-raised has-checked:font-semibold has-checked:text-text has-checked:shadow-card has-focus-visible:outline-3 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
