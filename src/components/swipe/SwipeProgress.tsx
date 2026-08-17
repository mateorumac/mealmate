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
      <span className="shrink-0 rounded-full border-2 border-brand-forest/70 bg-white/95 px-2.5 py-1 text-xs font-bold tabular-nums text-brand-forest shadow-sm">
        {Math.min(current, total)} {t.swipe.of} {total}
      </span>
    </div>
  );
}
