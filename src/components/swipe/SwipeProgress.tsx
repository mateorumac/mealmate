import { ProgressBar } from '../ui/ProgressBar';
import { useTranslation } from '../../hooks/useTranslation';

interface SwipeProgressProps {
  current: number;
  total: number;
}

export function SwipeProgress({ current, total }: SwipeProgressProps) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-3">
      <ProgressBar percent={(Math.min(current, total) / total) * 100} className="flex-1" />
      <p className="shrink-0 text-xs font-semibold tabular-nums text-text-secondary">
        {Math.min(current, total)} {t.swipe.of} {total}
      </p>
    </div>
  );
}
