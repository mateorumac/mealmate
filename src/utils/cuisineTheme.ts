import type { Cuisine, Locale } from '../types/common';

/** Soft pastel gradient backgrounds keyed by cuisine, used behind recipe emoji art. */
const CUISINE_GRADIENTS: Record<Cuisine, string> = {
  mediterranean: 'linear-gradient(135deg, #cdeef0, #9fd8dc)',
  croatian: 'linear-gradient(135deg, #ffd9d9, #cfe1ff)',
  italian: 'linear-gradient(135deg, #d7f5d0, #ffe1b3)',
  asian: 'linear-gradient(135deg, #ffd6e8, #ffb3c6)',
  mexican: 'linear-gradient(135deg, #ffe3ad, #ffb3a3)',
  american: 'linear-gradient(135deg, #cfe0ff, #ffd0d0)',
  'middle-eastern': 'linear-gradient(135deg, #ffe9b3, #ffcb85)',
  indian: 'linear-gradient(135deg, #ffdca8, #ff9f6b)',
  french: 'linear-gradient(135deg, #dbe8ff, #ffd6e0)',
  international: 'linear-gradient(135deg, #e3d6ff, #c3e6ff)',
};

/** Returns a soft cuisine-themed gradient for card/hero backgrounds. */
export function cuisineGradient(cuisine: Cuisine): string {
  return CUISINE_GRADIENTS[cuisine] ?? CUISINE_GRADIENTS.international;
}

/** Cuisine display names — not part of the main translations file since they're only used as chip labels. */
const CUISINE_LABELS: Record<Cuisine, { hr: string; en: string }> = {
  mediterranean: { hr: 'Mediteranska', en: 'Mediterranean' },
  croatian: { hr: 'Hrvatska', en: 'Croatian' },
  italian: { hr: 'Talijanska', en: 'Italian' },
  asian: { hr: 'Azijska', en: 'Asian' },
  mexican: { hr: 'Meksička', en: 'Mexican' },
  american: { hr: 'Američka', en: 'American' },
  'middle-eastern': { hr: 'Bliskoistočna', en: 'Middle Eastern' },
  indian: { hr: 'Indijska', en: 'Indian' },
  french: { hr: 'Francuska', en: 'French' },
  international: { hr: 'Internacionalna', en: 'International' },
};

export function cuisineLabel(cuisine: Cuisine, locale: Locale): string {
  return (CUISINE_LABELS[cuisine] ?? CUISINE_LABELS.international)[locale];
}
