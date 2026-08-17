import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  /** Leading icon rendered inside the field, e.g. an envelope for an email input. */
  icon?: ReactNode;
}

export function Input({ label, error, icon, className = '', id, ...rest }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
          {label}
        </label>
      )}
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-tertiary">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          // Focus state is a border-color change, not a ring (box-shadow) — a ring renders
          // outside the element's box and can be clipped by an ancestor's overflow-hidden;
          // a border is part of the box model and never bleeds out.
          className={`h-12 w-full rounded-xl border-2 bg-surface text-base text-text-primary placeholder:text-text-tertiary transition-colors focus:outline-none ${
            icon ? 'pl-11 pr-4' : 'px-4'
          } ${error ? 'border-danger' : 'border-border focus:border-brand-primary'} ${className}`}
          aria-invalid={Boolean(error)}
          {...rest}
        />
      </div>
      {error && <span className="text-sm text-danger">{error}</span>}
    </div>
  );
}
