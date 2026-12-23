import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './tone';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent',
  secondary: 'bg-sunken text-text',
  ghost: 'text-accent',
  danger: 'bg-danger text-on-danger',
};

const base =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full font-semibold ' +
  'transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = 'primary', className, ...props }: ButtonProps) {
  return (
    <button type="button" className={cx(base, 'px-6', variants[variant], className)} {...props} />
  );
}

interface IconButtonProps extends Omit<ButtonProps, 'children' | 'aria-label'> {
  label: string;
  icon: ReactNode;
}

export function IconButton({
  label,
  icon,
  variant = 'secondary',
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(base, 'min-w-12', variants[variant], className)}
      {...props}
    >
      {icon}
    </button>
  );
}
