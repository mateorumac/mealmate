import { formatMeasurements, type GroceryMeasurement } from '../engine/groceryAggregator';
import { translations } from '../i18n/translations';
import type { GroceryCategory, LocalizedString, Locale } from '../types/common';

export interface GroceryItem {
  name: LocalizedString;
  measurements: GroceryMeasurement[];
  category: GroceryCategory;
  bought: boolean;
}

/** Formats a grocery list as a plain-text share, grouped by category. */
export function generateGroceryText(items: GroceryItem[], locale: Locale): string {
  const t = translations[locale];
  const categoryOrder: GroceryCategory[] = [
    'produce',
    'dairy',
    'meat',
    'seafood',
    'bakery',
    'pantry',
    'spices',
    'oils',
    'frozen',
    'beverages',
  ];

  const lines: string[] = [`${t.grocery.title}`, ''];

  for (const category of categoryOrder) {
    const categoryItems = items.filter((item) => item.category === category);
    if (categoryItems.length === 0) continue;

    lines.push(`${t.grocery.categories[category]}:`);
    for (const item of categoryItems) {
      const check = item.bought ? '[x]' : '[ ]';
      lines.push(`${check} ${item.name[locale]} — ${formatMeasurements(item.measurements, locale)}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
