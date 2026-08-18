import type { ReactNode } from 'react';

/** A small uppercase section heading for grouping cards on an /app page. The frosted pill
 * (rather than plain text) keeps it legible over the app's decorative background illustration,
 * which busy sub-sections of the page would otherwise sit directly on top of. */
export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="inline-flex w-fit items-center rounded-full bg-surface/70 px-2.5 py-1 text-sm font-bold uppercase tracking-wide text-text-tertiary backdrop-blur-sm">
      {children}
    </h2>
  );
}
