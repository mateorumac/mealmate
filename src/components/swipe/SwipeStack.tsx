import { Heart, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { SwipeCard, type SwipeDirection } from './SwipeCard';
import { useTranslation } from '../../hooks/useTranslation';
import type { Recipe } from '../../types/recipe';

interface SwipeStackProps {
  /** The full ordered queue of recipes to swipe through. */
  recipes: Recipe[];
  /** Fired the moment a swipe decision is made (drag or tap). */
  onDecision: (recipe: Recipe, direction: SwipeDirection) => void;
  /**
   * Pass both of these together to drive tap-to-swipe from buttons rendered outside the
   * stack (e.g. a page-level footer). Omit both to get the stack's own built-in button row.
   */
  pendingDirection?: SwipeDirection | null;
  onSwipeConsumed?: () => void;
  /** Replaces the default "keep swiping" placeholder shown once the deck runs out. */
  emptyState?: ReactNode;
}

const VISIBLE_COUNT = 3;

/** Renders a swipeable card stack that fills its parent's box; promotes the next card after each swipe. */
export function SwipeStack({
  recipes,
  onDecision,
  pendingDirection: externalPendingDirection,
  onSwipeConsumed,
  emptyState,
}: SwipeStackProps) {
  const { t } = useTranslation();
  const [shownCount, setShownCount] = useState(0);
  const [internalPendingDirection, setInternalPendingDirection] = useState<SwipeDirection | null>(
    null,
  );

  // Controlled when the page drives its own buttons (SwipeOnboardingPage); uncontrolled
  // when nobody passed onSwipeConsumed, in which case the stack renders its own buttons
  // (DiscoverPage).
  const controlled = onSwipeConsumed !== undefined;
  const pendingDirection = controlled ? (externalPendingDirection ?? null) : internalPendingDirection;

  const visible = recipes.slice(shownCount, shownCount + VISIBLE_COUNT);

  const handleDecided = (direction: SwipeDirection) => {
    const top = visible[0];
    if (!top) return;
    onDecision(top, direction);
  };

  const removeTop = () => {
    setShownCount((count) => count + 1);
    if (controlled) {
      onSwipeConsumed?.();
    } else {
      setInternalPendingDirection(null);
    }
  };

  const triggerButtonSwipe = (direction: SwipeDirection) => {
    if (internalPendingDirection || visible.length === 0) return;
    setInternalPendingDirection(direction);
  };

  return (
    <div className={`flex ${controlled ? 'h-full' : ''} w-full flex-col items-center gap-6`}>
      <div
        className={`relative w-full ${controlled ? 'flex-1' : 'aspect-[3/4] max-w-sm'}`}
      >
        {visible.length === 0 &&
          (emptyState ?? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-[28px] border-2 border-dashed border-border px-8 text-center">
              <span className="text-5xl" aria-hidden="true">
                🎉
              </span>
              <p className="text-sm text-text-secondary">{t.swipe.keepSwiping}</p>
            </div>
          ))}
        {visible.map((recipe, i) => (
          <SwipeCard
            key={recipe.id}
            recipe={recipe}
            stackPosition={i}
            forceSwipe={i === 0 ? pendingDirection : null}
            onDecided={i === 0 ? handleDecided : undefined}
            onExitComplete={i === 0 ? removeTop : undefined}
          />
        ))}
      </div>

      {!controlled && (
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => triggerButtonSwipe('dislike')}
            aria-label={t.swipe.nope}
            className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-danger shadow-sm transition-transform hover:scale-105 active:scale-95"
          >
            <X size={26} />
          </button>
          <button
            type="button"
            onClick={() => triggerButtonSwipe('like')}
            aria-label={t.swipe.yum}
            className="flex h-14 w-14 items-center justify-center rounded-full border border-border bg-surface text-brand-primary shadow-sm transition-transform hover:scale-105 active:scale-95"
          >
            <Heart size={24} fill="currentColor" />
          </button>
        </div>
      )}
    </div>
  );
}
