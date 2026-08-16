import { useId, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, className = '', id, ...rest }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
          {label}
        </label>
      )}
      <input
        id={inputId}
        // Focus state is a border-color change, not a ring (box-shadow) — a ring renders
        // outside the element's box and can be clipped by an ancestor's overflow-hidden;
        // a border is part of the box model and never bleeds out.
        className={`h-12 w-full rounded-xl border-2 bg-surface px-4 text-base text-text-primary placeholder:text-text-tertiary transition-colors focus:outline-none ${
          error ? 'border-danger' : 'border-border focus:border-brand-primary'
        } ${className}`}
        aria-invalid={Boolean(error)}
        {...rest}
      />
      {error && <span className="text-sm text-danger">{error}</span>}
    </div>
  );
}
