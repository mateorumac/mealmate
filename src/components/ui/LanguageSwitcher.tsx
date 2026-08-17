import { useLanguageStore } from '../../stores/useLanguageStore';
import type { Locale } from '../../types/common';

// Text codes, not flag emoji: several platforms (Windows chief among them) have no color-flag
// glyphs and silently fall back to rendering the two-letter country code anyway — so a deliberate
// text pill looks identical to the "working" case everywhere instead of leaving it to font luck.
const OPTIONS: { locale: Locale; code: string; label: string }[] = [
  { locale: 'hr', code: 'HR', label: 'Hrvatski' },
  { locale: 'en', code: 'EN', label: 'English' },
];

export function LanguageSwitcher() {
  const locale = useLanguageStore((state) => state.locale);
  const setLocale = useLanguageStore((state) => state.setLocale);

  return (
    <div className="inline-flex items-center gap-0.5 rounded-full border border-border/60 bg-surface/90 p-1 shadow-sm backdrop-blur-sm">
      {OPTIONS.map((option) => (
        <button
          key={option.locale}
          type="button"
          onClick={() => setLocale(option.locale)}
          aria-label={option.label}
          aria-pressed={locale === option.locale}
          className={`flex h-7 items-center justify-center rounded-full px-3 text-xs font-bold tracking-wide transition-colors ${
            locale === option.locale
              ? 'bg-brand-forest text-white'
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {option.code}
        </button>
      ))}
    </div>
  );
}
