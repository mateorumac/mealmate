import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { Clock, Flame } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocalized } from '../../hooks/useLocalized';
import { useTranslation } from '../../hooks/useTranslation';
import { cuisineGradient, cuisineLabel } from '../../utils/cuisineTheme';
import type { Recipe } from '../../types/recipe';

export type SwipeDirection = 'like' | 'dislike';

interface SwipeCardProps {
  recipe: Recipe;
  /** 0 = top of the stack (draggable), 1/2 = stacked behind it. */
  stackPosition: number;
  /** Set by tap-to-swipe buttons to trigger the same exit animation as a drag. */
  forceSwipe?: SwipeDirection | null;
  onDecided?: (direction: SwipeDirection) => void;
  onExitComplete?: () => void;
}

const SWIPE_THRESHOLD = 100;
const VELOCITY_THRESHOLD = 500;
const EXIT_DISTANCE = 1000;

export function SwipeCard({
  recipe,
  stackPosition,
  forceSwipe,
  onDecided,
  onExitComplete,
}: SwipeCardProps) {
  const loc = useLocalized();
  const { t, locale } = useTranslation();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-300, 300], [-15, 15]);
  const cardOpacity = useTransform(x, [-300, -200, 0, 200, 300], [0.5, 1, 1, 1, 0.5]);
  const likeStampOpacity = useTransform(x, [20, 120], [0, 1]);
  const nopeStampOpacity = useTransform(x, [-120, -20], [1, 0]);

  const [isExiting, setIsExiting] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const isTop = stackPosition === 0;
  const showPhoto = Boolean(recipe.imageUrl) && !imageFailed;

  const decide = (direction: SwipeDirection) => {
    if (isExiting) return;
    setIsExiting(true);
    onDecided?.(direction);
    animate(x, direction === 'like' ? EXIT_DISTANCE : -EXIT_DISTANCE, {
      type: 'spring',
      stiffness: 260,
      damping: 26,
      onComplete: () => onExitComplete?.(),
    });
  };

  useEffect(() => {
    if (forceSwipe) decide(forceSwipe);
    // Only re-run when a new tap-to-swipe direction comes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceSwipe]);

  const handleDragEnd = (
    _event: PointerEvent | MouseEvent | TouchEvent,
    info: { offset: { x: number }; velocity: { x: number } },
  ) => {
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > VELOCITY_THRESHOLD) {
      decide('like');
    } else if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -VELOCITY_THRESHOLD) {
      decide('dislike');
    }
    // Otherwise dragConstraints springs the card back to 0 on its own.
  };

  const totalTime = recipe.prepTime + recipe.cookTime;

  return (
    <motion.div
      className="absolute inset-0 select-none overflow-hidden rounded-[28px] border border-black/5 bg-surface shadow-[0_28px_60px_-22px_rgba(15,23,42,0.45)] outline-none"
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : 0,
        opacity: isTop ? cardOpacity : 1,
        zIndex: 30 - stackPosition,
        touchAction: 'pan-y',
      }}
      drag={isTop && !isExiting ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={handleDragEnd}
      animate={{ scale: 1 - stackPosition * 0.05, y: stackPosition * 12 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
    >
      <div
        className="relative flex h-[60%] items-center justify-center overflow-hidden"
        style={{ background: cuisineGradient(recipe.cuisine) }}
      >
        {showPhoto ? (
          <>
            <img
              src={recipe.imageUrl}
              alt=""
              draggable={false}
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover"
            />
            {/* Grounds the cuisine chip and gives the photo-to-details seam a soft transition
                instead of a hard cut, regardless of how bright the photo is. */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 to-transparent"
              aria-hidden="true"
            />
          </>
        ) : (
          <>
            <div
              className="absolute h-[75%] w-[75%] rounded-full bg-white/30 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="absolute h-[40%] w-[40%] rounded-full bg-white/40 blur-2xl"
              aria-hidden="true"
            />
            <span
              className="relative text-[104px] leading-none drop-shadow-[0_18px_28px_rgba(15,23,42,0.22)]"
              aria-hidden="true"
            >
              {recipe.emoji}
            </span>
          </>
        )}

        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-text-primary shadow-sm backdrop-blur-sm">
          {cuisineLabel(recipe.cuisine, locale)}
        </span>
      </div>

      <div className="flex h-[40%] flex-col justify-center gap-2.5 border-t border-border/60 px-6 py-4">
        <h3 className="line-clamp-2 text-xl font-bold leading-snug text-text-primary">
          {loc(recipe.name)}
        </h3>
        <div className="flex items-center gap-2 text-sm font-medium text-text-secondary">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-1">
            <Clock size={16} strokeWidth={2.25} aria-hidden="true" />
            {totalTime} {t.plan.minutes}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-1">
            <Flame size={16} strokeWidth={2.25} aria-hidden="true" />
            {Math.round(recipe.nutrition.calories)} {t.plan.calories}
          </span>
        </div>
        {recipe.aipCompatible && (
          <span className="inline-flex w-fit items-center rounded-full bg-brand-primary-light px-2.5 py-1 text-xs font-medium text-brand-primary">
            {t.recipe.aipBadge}
          </span>
        )}
      </div>

      {isTop && (
        <>
          <motion.div
            style={{ opacity: likeStampOpacity }}
            className="pointer-events-none absolute left-6 top-8 rotate-[-12deg] rounded-xl border-4 border-brand-primary px-3 py-1.5 text-2xl font-black uppercase tracking-wide text-brand-primary"
          >
            {t.swipe.yum} 😋
          </motion.div>
          <motion.div
            style={{ opacity: nopeStampOpacity }}
            className="pointer-events-none absolute right-6 top-8 rotate-[12deg] rounded-xl border-4 border-danger px-3 py-1.5 text-2xl font-black uppercase tracking-wide text-danger"
          >
            {t.swipe.nope} 🙅
          </motion.div>
        </>
      )}
    </motion.div>
  );
}
