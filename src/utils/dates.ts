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
 * Resolves the first day of the next 7-day plan window.
 *
 * By default, anchors to the *next* occurrence of `startDay` (0 = Monday ..
 * 6 = Sunday, as used in AccountSettings.planStartDay) — today itself if
 * today already is the start day. Pass `startFromToday: true` to instead
 * start the window today regardless of the configured start day.
 */
export function resolveWeekStart(startDay: number, options?: { startFromToday?: boolean }): Date {
  const today = startOfDay(new Date());
  if (options?.startFromToday) return today;

  const todayIndex = toMondayFirstIndex(today.getDay());
  const daysUntilStart = (startDay - todayIndex + 7) % 7;
  return addDays(today, daysUntilStart);
}

/** Returns the 7 consecutive dates of a plan window starting at `weekStart`. */
export function getWeekDates(weekStart: Date): Date[] {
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
