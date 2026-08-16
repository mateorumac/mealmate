import { useLanguageStore } from '../../stores/useLanguageStore';
import type { Locale } from '../../types/common';

const OPTIONS: { locale: Locale; flag: string; label: string }[] = [
  { locale: 'hr', flag: '🇭🇷', label: 'Hrvatski' },
  { locale: 'en', flag: '🇬🇧', label: 'English' },
];

export function LanguageSwitcher() {
  const locale = useLanguageStore((state) => state.locale);
  const setLocale = useLanguageStore((state) => state.setLocale);

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-surface p-1">
      {OPTIONS.map((option) => (
        <button
          key={option.locale}
          type="button"
          onClick={() => setLocale(option.locale)}
          aria-label={option.label}
          aria-pressed={locale === option.locale}
          className={`flex h-8 w-8 items-center justify-center rounded-full text-base transition-colors ${
            locale === option.locale ? 'bg-brand-primary' : 'hover:bg-surface-secondary'
          }`}
        >
          {option.flag}
        </button>
      ))}
    </div>
  );
}
