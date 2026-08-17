import type { Variants } from 'framer-motion';

/** A gentle, decelerating curve (no overshoot) for fade/rise entrances — the same family of
 * easing iOS uses for view transitions, rather than a linear or generic ease-in-out. Shared by
 * the welcome screen and the onboarding wizard so both surfaces read as one entrance rhythm. */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Staggers direct children in on mount. Pair with `fadeRiseItem` on each child. */
export const staggerContainer: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

export const fadeRiseItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT } },
};

/** A springier, slightly bouncier entrance for a hero mark — a soft "pop" rather than a plain
 * fade, like an app icon or splash mark settling into place. */
export const popIn: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.85, filter: 'blur(8px)' },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { type: 'spring', stiffness: 260, damping: 22, mass: 0.9 },
  },
};
