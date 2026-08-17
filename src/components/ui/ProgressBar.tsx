interface ProgressBarProps {
  percent: number;
  className?: string;
}

/** Thin horizontal progress bar. `percent` is clamped to 0-100. */
export function ProgressBar({ percent, className = '' }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, percent));

  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full border border-brand-forest/40 bg-white/95 ${className}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-brand-primary transition-all duration-300 ease-out"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
