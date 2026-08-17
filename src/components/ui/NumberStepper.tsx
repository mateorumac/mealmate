import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  /** Overrides the +/- buttons' border/background — the default `border-border` (a near-white
   * gray) all but disappears when this sits on a tinted card instead of the plain white
   * surface it's normally used on. */
  buttonClassName?: string;
}

export function NumberStepper({
  value,
  onChange,
  min = 1,
  max = 20,
  step = 1,
  label,
  buttonClassName = 'border-border',
}: NumberStepperProps) {
  const decrement = () => onChange(Math.max(min, value - step));
  const increment = () => onChange(Math.min(max, value + step));

  return (
    <div className="flex items-center justify-between gap-4">
      {label && <span className="text-sm font-medium text-text-primary">{label}</span>}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={decrement}
          disabled={value <= min}
          aria-label="decrement"
          className={`flex h-10 w-10 items-center justify-center rounded-full border text-text-primary transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-40 ${buttonClassName}`}
        >
          <Minus size={18} />
        </button>
        <span className="w-8 text-center text-lg font-semibold tabular-nums text-text-primary">
          {value}
        </span>
        <button
          type="button"
          onClick={increment}
          disabled={value >= max}
          aria-label="increment"
          className={`flex h-10 w-10 items-center justify-center rounded-full border text-text-primary transition-colors hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-40 ${buttonClassName}`}
        >
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
}
