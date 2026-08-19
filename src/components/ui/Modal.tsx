import { AnimatePresence, motion } from 'framer-motion';
import { Children, type ReactNode } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  /** A lucide icon rendered in a tinted circle above the title — turns the dialog into a
   * centered iOS-style alert (icon, centered title, centered message) instead of the plain
   * left-aligned layout used for content-heavy modals like a scrollable history list. */
  icon?: ReactNode;
  /** Tints the icon circle. 'danger' for destructive confirmations (delete, clear data). */
  tone?: 'neutral' | 'danger';
}

const TONE_CLASSES: Record<'neutral' | 'danger', string> = {
  neutral: 'bg-brand-primary-light text-brand-primary',
  danger: 'bg-danger-light text-danger',
};

export function Modal({ isOpen, onClose, title, children, actions, icon, tone = 'neutral' }: ModalProps) {
  const isAlert = Boolean(icon);
  // Every current call site passes exactly two buttons (Cancel + Confirm/Delete) — laid out as
  // an even two-up row, matching the platform's alert convention, rather than the old
  // right-aligned, content-width pair. A single action still gets the full width to itself.
  const actionCount = Children.count(actions);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            className="relative w-full max-w-sm rounded-[28px] bg-surface p-6 shadow-[0_24px_48px_-20px_rgba(15,23,42,0.45)] ring-1 ring-border/60"
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 4 }}
            transition={{ type: 'spring', damping: 26, stiffness: 380 }}
          >
            {icon && (
              <div
                className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full ${TONE_CLASSES[tone]}`}
                aria-hidden="true"
              >
                {icon}
              </div>
            )}
            {title && (
              <h2
                className={
                  isAlert
                    ? 'text-center text-[19px] font-bold text-text-primary'
                    : 'mb-2 text-lg font-semibold text-text-primary'
                }
              >
                {title}
              </h2>
            )}
            <div
              className={
                isAlert
                  ? 'mt-1.5 text-center text-[15px] leading-relaxed text-text-secondary'
                  : 'text-text-secondary'
              }
            >
              {children}
            </div>
            {actions && (
              // The grid's default item-stretch isn't enough on its own — Button is
              // inline-flex, so it needs an explicit w-full to actually fill its column instead
              // of just sizing to its own text. [&>*]:w-full applies that to both buttons
              // without every call site having to remember it.
              <div
                className={
                  actionCount >= 2
                    ? 'mt-6 grid grid-cols-2 gap-3 [&>*]:w-full'
                    : 'mt-6 flex gap-3 [&>*]:w-full'
                }
              >
                {actions}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
