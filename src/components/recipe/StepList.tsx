import { useLocalized } from '../../hooks/useLocalized';
import type { LocalizedString } from '../../types/common';

interface StepListProps {
  steps: LocalizedString[];
}

export function StepList({ steps }: StepListProps) {
  const loc = useLocalized();

  return (
    <ol className="flex flex-col gap-3">
      {steps.map((step, index) => (
        <li key={index} className="flex gap-3">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-xs font-bold text-brand-primary">
            {index + 1}
          </span>
          <p className="text-sm leading-relaxed text-text-primary">{loc(step)}</p>
        </li>
      ))}
    </ol>
  );
}
