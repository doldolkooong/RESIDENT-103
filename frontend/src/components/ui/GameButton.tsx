import type { ComponentPropsWithRef } from 'react';

type GameButtonProps = ComponentPropsWithRef<'button'> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  loading?: boolean;
  block?: boolean;
};

export function GameButton({
  variant = 'secondary',
  loading = false,
  block = false,
  disabled = false,
  className = '',
  children,
  type = 'button',
  ...props
}: GameButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={[
        'r103-button',
        `r103-button--${variant}`,
        block ? 'r103-button--block' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {loading && <span className="r103-spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
