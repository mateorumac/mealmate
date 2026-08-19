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
// The exit spring's `onComplete` only fires once it physically settles at EXIT_DISTANCE, but
// the card is visually clear of the screen long before that — settling that last stretch is
// a slow tail (damping here is just past critical for its stiffness, so it's a crawl, not an
// oscillation) that has nothing left to show. Promoting the next card as soon as `x` passes
// this — well past any real viewport width — instead of waiting for true rest removes that
// dead time without touching the spring itself, so the fling still looks and feels the same.
const OFFSCREEN_THRESHOLD = 460;
// Stack depth, per step back: how far a card sits down, how much smaller it reads, how dim
// and how soft-focused it is. Every card is always laid out at the full inset-0 box — depth
// comes entirely from these cosmetic properties, never from the box actually shrinking, so
// there is no frame where a card fails to fully cover what's behind it and nothing can ever
// show through a gap. The scale step is intentionally tiny (a couple of percent): enough to
// register as "further away," small enough that even its rounded-corner antialiasing never
// has room to pick up a stray pixel from a neighboring layer.
const STACK_Y_STEP = 14;
const STACK_SCALE_STEP = 0.025;
const STACK_BLUR_STEP = 1.2;
const STACK_DIM_STEP = 0.1;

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
    // Promote the next card the moment this one clears the screen, not when the spring
    // considers itself fully at rest — see OFFSCREEN_THRESHOLD above. Guarded with a flag
    // since both onUpdate and onComplete can reach the offscreen check.
    let promoted = false;
    const promoteOnce = () => {
      if (promoted) return;
      promoted = true;
      onExitComplete?.();
    };
    // damping raised from 26 -> 34 (close to critical for this stiffness/mass) so the card
    // glides straight off-screen instead of wobbling on its way out.
    animate(x, direction === 'like' ? EXIT_DISTANCE : -EXIT_DISTANCE, {
      type: 'spring',
      stiffness: 260,
      damping: 34,
      onUpdate: (latest) => {
        if (Math.abs(latest) >= OFFSCREEN_THRESHOLD) promoteOnce();
      },
      onComplete: promoteOnce,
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
    // Positioning/transform shell only — deliberately NOT the element that clips corners
    // (that's the static inner card below). Always the full inset-0 box: depth for the cards
    // behind comes from `scale`/blur/dim below, not from resizing, so this shell never has to
    // stop fully covering whatever the app renders behind the stack.
    <motion.div
      className="absolute inset-0 select-none outline-none"
      style={{
        x: isTop ? x : 0,
        rotate: isTop ? rotate : 0,
        opacity: isTop ? cardOpacity : 1 - stackPosition * STACK_DIM_STEP,
        zIndex: 30 - stackPosition,
        touchAction: 'pan-y',
      }}
      drag={isTop && !isExiting ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      onDragEnd={handleDragEnd}
      animate={{
        y: stackPosition * STACK_Y_STEP,
        scale: 1 - stackPosition * STACK_SCALE_STEP,
        filter: `blur(${stackPosition * STACK_BLUR_STEP}px)`,
      }}
      // Pushed stiffer and lighter again (was 520/40/0.8) — this settles noticeably quicker
      // still, closer to a snap than an ease, while damping stays at nearly the same ratio
      // (~0.93, just shy of critical) so it doesn't lose the tiny bit of overshoot that keeps
      // it feeling springy rather than mechanical. Scale never dips below its resting value on
      // the way there, so there's still nothing for the depth cue to ever uncover.
      transition={{ type: 'spring', stiffness: 800, damping: 44, mass: 0.7 }}
    >
      <div
        // Deliberately a plain div, not a motion.div: no property on this element is ever
        // animated, so the shadow stays static — no per-frame alpha fade to "wait" on, and its
        // blur/spread are tight enough on their own that a dragged/flung card's shadow never
        // reaches far enough to sweep across the card behind it.
        className="h-full w-full overflow-hidden rounded-[28px] border border-black/5 bg-surface shadow-[0_2px_8px_-4px_rgba(15,23,42,0.14),0_14px_28px_-14px_rgba(15,23,42,0.32)]"
      >
        <div
          // The cuisine gradient is vivid by design (it's the hero background for the emoji
          // fallback below), which is exactly why it can't sit behind a real photo: any sliver
          // of it that shows past the photo for even a frame — while the stack is mid-spring,
          // while a card is a "peeking" neighbor behind the top one, whatever the exact
          // cause — reads as a colorful flash. Photo cards get a neutral placeholder instead,
          // so there's no saturated color back there left to leak.
          className={`relative flex h-[68%] items-center justify-center overflow-hidden ${
            showPhoto ? 'bg-surface-secondary' : ''
          }`}
          style={showPhoto ? undefined : { background: cuisineGradient(recipe.cuisine) }}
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

          {recipe.aipCompatible && (
            <span className="absolute bottom-3 left-4 inline-flex items-center rounded-full bg-brand-primary/90 px-2.5 py-1 text-xs font-medium text-white shadow-sm backdrop-blur-sm">
              {t.recipe.aipBadge}
            </span>
          )}
        </div>

        <div className="flex h-[32%] flex-col justify-center gap-2 border-t border-border/60 px-6 py-2.5">
          <h3 className="line-clamp-2 text-xl font-bold leading-snug text-text-primary">
            {loc(recipe.name)}
          </h3>
          <div className="flex items-center gap-2 text-sm font-medium text-text-secondary">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-1">
              <Clock size={16} strokeWidth={2.25} className="text-sky-500" aria-hidden="true" />
              {totalTime} {t.plan.minutes}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-secondary px-2.5 py-1">
              <Flame size={16} strokeWidth={2.25} className="text-orange-600" aria-hidden="true" />
              {Math.round(recipe.nutrition.calories)} {t.plan.calories}
            </span>
          </div>
        </div>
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
