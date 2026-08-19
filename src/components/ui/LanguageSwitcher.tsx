import { useLanguageStore } from '../../stores/useLanguageStore';
import type { Locale } from '../../types/common';

// Text codes, not flag emoji: several platforms (Windows chief among them) have no color-flag
// glyphs and silently fall back to rendering the two-letter country code anyway — so a deliberate
// text pill looks identical to the "working" case everywhere instead of leaving it to font luck.
const OPTIONS: { locale: Locale; code: string; label: string }[] = [
  { locale: 'hr', code: 'HR', label: 'Hrvatski' },
  { locale: 'en', code: 'EN', label: 'English' },
];

interface LanguageSwitcherProps {
  /** 'primary' (default) matches the brand green used for every other selected control in the
   * app — chips, active nav, steppers. 'forest' opts into the deeper logo green reserved for
   * surfaces where the wordmark itself sets the color bar, e.g. the welcome screen. */
  tone?: 'primary' | 'forest';
  /** Fixed width per option button, replacing the default text-hugging horizontal padding — lets
   * a caller line this control up with a sibling toggle of a known width (e.g. the profile page's
   * start-day toggle), without affecting other call sites. */
  optionWidthClassName?: string;
}

const TONE_CLASSES: Record<NonNullable<LanguageSwitcherProps['tone']>, string> = {
  primary: 'bg-brand-primary text-white',
  forest: 'bg-brand-forest text-white',
};

export function LanguageSwitcher({ tone = 'primary', optionWidthClassName }: LanguageSwitcherProps) {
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
          className={`flex h-7 items-center justify-center rounded-full text-xs font-bold tracking-wide transition-colors ${optionWidthClassName ?? 'px-3'} ${
            locale === option.locale
              ? TONE_CLASSES[tone]
              : 'text-text-secondary hover:text-text-primary'
          }`}
        >
          {option.code}
        </button>
      ))}
    </div>
  );
}
