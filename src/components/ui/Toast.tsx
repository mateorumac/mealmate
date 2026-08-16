import { AnimatePresence, motion } from 'framer-motion';

interface ToastProps {
  message: string;
  visible: boolean;
}

/** A small floating confirmation message anchored above the mobile tab bar / bottom of the screen. */
export function Toast({ message, visible }: ToastProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6"
        >
          <div className="rounded-full bg-text-primary px-4 py-2.5 text-sm font-medium text-surface shadow-lg">
            {message}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
