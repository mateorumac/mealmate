import { addDays, startOfDay } from 'date-fns';
import { translations } from '../i18n/translations';
import type { Locale } from '../types/common';

const SHORT_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const FULL_KEYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

/** Converts JS Date#getDay() (0 = Sunday) into our Monday-first index (0 = Monday). */
function toMondayFirstIndex(jsDay: number): number {
  return (jsDay + 6) % 7;
}

/**
 * Returns the 7 dates of the current week, starting from `startDay`
 * (0 = Monday .. 6 = Sunday), as used in AccountSettings.planStartDay.
 */
export function getWeekDates(startDay: number): Date[] {
  const today = startOfDay(new Date());
  const todayIndex = toMondayFirstIndex(today.getDay());
  const diffToStart = todayIndex - startDay;
  const weekStart = addDays(today, -((diffToStart + 7) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function formatDayShort(date: Date, locale: Locale): string {
  const key = SHORT_KEYS[toMondayFirstIndex(date.getDay())];
  return translations[locale].days.short[key];
}

export function formatDayFull(date: Date, locale: Locale): string {
  const key = FULL_KEYS[toMondayFirstIndex(date.getDay())];
  return translations[locale].days.full[key];
}
