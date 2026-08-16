import type { Locale } from '../types/common';

const intlLocale: Record<Locale, string> = {
  hr: 'hr-HR',
  en: 'en-US',
};

/** Formats a number using locale conventions (e.g. "1.234,5" for hr vs "1,234.5" for en). */
export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(intlLocale[locale]).format(n);
}

/** Formats an ISO date string using locale conventions (e.g. "16.8.2026." for hr vs "August 16, 2026" for en). */
export function formatDate(dateStr: string, locale: Locale): string {
  const date = new Date(dateStr);
  if (locale === 'hr') {
    return new Intl.DateTimeFormat('hr-HR', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).format(date);
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}
