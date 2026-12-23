import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cx } from './tone';

interface ControlProps {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': boolean;
}

interface FieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (control: ControlProps) => ReactNode;
}

export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  const message = error ?? hint;
  const messageId = `${id}-msg`;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}
      </label>
      {children({
        id,
        'aria-describedby': message ? messageId : undefined,
        'aria-invalid': Boolean(error),
      })}
      {message && (
        <p
          id={messageId}
          role={error ? 'alert' : undefined}
          className={cx('mt-1.5 text-sm', error ? 'text-danger' : 'text-muted')}
        >
          {message}
        </p>
      )}
    </div>
  );
}

/** text-base (16 px) evita o zoom automático do iPhone ao focar. */
export const inputClass =
  'min-h-12 w-full min-w-0 rounded-2xl border border-line bg-surface px-4 text-base text-text ' +
  'placeholder:text-muted aria-invalid:border-danger';

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> & {
  label: string;
  hint?: string;
  error?: string | undefined;
  value: string;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, error, onChange, ...input }: InputProps) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <input
          {...control}
          {...input}
          onChange={(e) => onChange(e.target.value)}
          className={inputClass}
        />
      )}
    </Field>
  );
}

/** Data e hora civis ("AAAA-MM-DDTHH:mm"). A conversão de fuso cabe ao domínio. */
export function DateTimeField(props: Omit<InputProps, 'type'>) {
  return <TextField {...props} type="datetime-local" />;
}
