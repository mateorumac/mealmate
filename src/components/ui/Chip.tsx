interface ChipProps {
  label: string;
  selected: boolean;
  onClick: () => void;
  emoji?: string;
  disabled?: boolean;
}

export function Chip({ label, selected, onClick, emoji, disabled = false }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        selected
          ? 'border-brand-primary bg-brand-primary text-white'
          : 'border-border bg-surface text-text-secondary hover:border-text-tertiary'
      }`}
    >
      {emoji && <span aria-hidden="true">{emoji}</span>}
      {label}
    </button>
  );
}
