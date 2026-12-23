import { useId, type ComponentPropsWithRef } from 'react';

type GameInputProps = ComponentPropsWithRef<'input'> & {
  label: string;
  hint?: string;
  error?: string;
};

export function GameInput({ id, label, hint, error, className = '', ...props }: GameInputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  const describedBy = [
    props['aria-describedby'],
    hint ? `${inputId}-hint` : '',
    error ? `${inputId}-error` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="r103-field">
      <label className="r103-label" htmlFor={inputId}>
        {label}
      </label>

      <input
        {...props}
        id={inputId}
        className={`r103-input ${className}`.trim()}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={describedBy || undefined}
      />

      {hint && (
        <span id={`${inputId}-hint`} className="r103-field-hint">
          {hint}
        </span>
      )}

      {error && (
        <span id={`${inputId}-error`} className="r103-field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
