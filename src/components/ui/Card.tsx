import type { ReactNode, MouseEventHandler } from 'react';

interface CardProps {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLDivElement | HTMLButtonElement>;
  className?: string;
  /**
   * Highlights the card as the active choice, via a border (not a ring/box-shadow, which
   * can bleed outside the element and get clipped by an ancestor's overflow-hidden) and a
   * tinted background — both computed together in one ternary so a caller's conditional
   * class can never lose a same-property cascade fight against Card's own base classes
   * (Tailwind resolves same-specificity conflicts by generated stylesheet order, not by
   * where the class sits in the concatenated string).
   */
  selected?: boolean;
}

export function Card({ children, onClick, className = '', selected = false }: CardProps) {
  const state = selected ? 'border-brand-primary bg-brand-primary-light' : 'border-transparent bg-surface';
  const base = `rounded-2xl border-2 p-4 shadow-sm transition-colors ${state} ${className}`;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${base} block w-full text-left transition-shadow hover:shadow-md active:shadow-sm`}
      >
        {children}
      </button>
    );
  }

  return <div className={base}>{children}</div>;
}
