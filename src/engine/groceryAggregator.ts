import type { GroceryCategory, Locale, LocalizedString } from '../types/common';
import type { MealPlan } from '../types/plan';
import type { Recipe } from '../types/recipe';

/** One amount+unit line within a merged grocery item (e.g. "2 small" and "120 g" of the same ingredient). */
export interface GroceryMeasurement {
  amount: number;
  unit: string;
}

export interface GroceryItem {
  key: string;
  name: LocalizedString;
  measurements: GroceryMeasurement[];
  category: GroceryCategory;
}

export type GroceryList = Partial<Record<GroceryCategory, GroceryItem[]>>;

const DEFAULT_CATEGORY: GroceryCategory = 'pantry';

/** Capitalizes just the first letter, using that language's own casing rules (e.g. "avokado" -> "Avokado"). */
function capitalize(text: string, locale: Locale): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Capitalizes both translations of an ingredient's name, each with its own language's casing rules. */
function capitalizeName(name: LocalizedString): LocalizedString {
  return { hr: capitalize(name.hr, 'hr'), en: capitalize(name.en, 'en') };
}

/** "2.5 g" — rounds to one decimal and omits a blank unit. */
export function formatMeasurement({ amount, unit }: GroceryMeasurement): string {
  const rounded = Math.round(amount * 10) / 10;
  return unit.trim() ? `${rounded} ${unit}` : `${rounded}`;
}

/** Joins every measurement line for an item into one display string, e.g. "2 small, 1 medium". */
export function formatMeasurements(measurements: GroceryMeasurement[]): string {
  return measurements.map(formatMeasurement).join(', ');
}

/**
 * Builds a shopping list from a meal plan: scales each recipe's ingredients to the meal's
 * serving count, then merges lines for the same ingredient. Recipes source ingredient names
 * inconsistently ("avocado", "avocados", "hass avocado", ...), so ingredients are grouped by
 * their normalized *displayed* name rather than the raw English source name — that's what the
 * shopper actually compares. Amounts are summed when the unit also matches; when the same
 * ingredient shows up in incompatible units (e.g. "1 medium" and "120 g"), both measurements are
 * kept on the one merged line instead of splitting into separate list rows. Groups by category
 * and sorts alphabetically by the displayed name within each category.
 */
export function aggregateGroceries(
  plan: MealPlan,
  recipes: Recipe[],
  numberOfPeople: number,
  locale: Locale,
): GroceryList {
  const merged = new Map<string, GroceryItem>();

  for (const day of plan.days) {
    for (const meal of day.meals) {
      const recipe = recipes.find((r) => r.id === meal.recipeId);
      if (!recipe) continue;
      const servings = meal.servings || numberOfPeople;
      const scale = servings / recipe.servings;

      for (const ingredient of recipe.ingredients) {
        const nameKey = ingredient.name[locale].trim().toLowerCase();
        const unitKey = ingredient.unit.trim().toLowerCase();
        const category = ingredient.category ?? DEFAULT_CATEGORY;
        const scaledAmount = ingredient.amount * scale;

        let item = merged.get(nameKey);
        if (!item) {
          item = { key: nameKey, name: capitalizeName(ingredient.name), measurements: [], category };
          merged.set(nameKey, item);
        }

        const existingMeasurement = item.measurements.find(
          (m) => m.unit.trim().toLowerCase() === unitKey,
        );
        if (existingMeasurement) {
          existingMeasurement.amount += scaledAmount;
        } else {
          item.measurements.push({ amount: scaledAmount, unit: ingredient.unit });
        }
      }
    }
  }

  const groceryList: GroceryList = {};
  for (const item of merged.values()) {
    const bucket = groceryList[item.category] ?? [];
    bucket.push(item);
    groceryList[item.category] = bucket;
  }

  for (const items of Object.values(groceryList)) {
    items?.sort((a, b) => a.name[locale].localeCompare(b.name[locale]));
  }

  return groceryList;
}
