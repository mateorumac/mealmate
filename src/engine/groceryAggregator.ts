import type { GroceryCategory, Locale, LocalizedString } from '../types/common';
import type { MealPlan } from '../types/plan';
import type { Recipe } from '../types/recipe';
import { translateUnit } from '../utils/units';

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

/**
 * Unit vocabulary used across recipe data, grouped into the three shapes a shopper actually
 * cares about: how many pieces, how much it weighs, how much it measures by volume. Units within
 * a group get converted to that group's base unit (via the multiplier) so they can be summed
 * into one line instead of listed side by side. A size adjective ("1 medium", "2 small") is just
 * a count of one piece each here — a shopping list doesn't need to track produce size.
 * Units with no sensible common ground (bunches, leaves, cloves-as-a-recipe-fraction, "to taste",
 * "servings") are left alone and stay as their own separate measurement.
 */
const COUNT_UNITS = new Set([
  '',
  'kom',
  'komad',
  'komada',
  'piece',
  'pieces',
  'small',
  'medium',
  'large',
  'small size',
  'medium size',
  'large size',
  'clove',
  'cloves',
]);

const MASS_UNITS: Record<string, number> = {
  g: 1,
  gr: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  kgs: 1000,
  kilogram: 1000,
  kilograms: 1000,
  oz: 28.35,
  ounce: 28.35,
  ounces: 28.35,
  lb: 453.6,
  lbs: 453.6,
  pound: 453.6,
  pounds: 453.6,
};

const VOLUME_UNITS: Record<string, number> = {
  ml: 1,
  milliliter: 1,
  milliliters: 1,
  l: 1000,
  liter: 1000,
  liters: 1000,
  tsp: 5,
  tsps: 5,
  teaspoon: 5,
  teaspoons: 5,
  // Croatian spoon measurements — "žličica" (little spoon) is a teaspoon, "žlica"/"žlice"
  // (spoon/spoons) is a tablespoon, both known, fixed ml quantities like their English counterparts.
  žličica: 5,
  žličice: 5,
  tbsp: 15,
  tbsps: 15,
  tablespoon: 15,
  tablespoons: 15,
  žlica: 15,
  žlice: 15,
  cup: 240,
  cups: 240,
  pt: 473,
  pts: 473,
  pint: 473,
  pints: 473,
  gallon: 3785,
  gallons: 3785,
};

/**
 * Grams for one typical raw/uncooked serving of a few staples whose recipes sometimes give an
 * amount as a bare "servings" count rather than a weight. Converting those to grams lets them
 * merge with any gram amounts of the same ingredient found elsewhere, instead of showing an
 * unhelpful "4 servings" on a shopping list. Matched by keyword against the ingredient's English
 * name; these are common reference weights, not a precise per-recipe figure — a shopping list
 * needs "buy enough", not lab precision.
 */
const STAPLE_SERVING_GRAMS: [pattern: RegExp, grams: number][] = [
  [/\brice\b/, 75],
  [/\bpasta\b/, 85],
  [/\bpotato/, 150],
];

/** Grams for one serving of a recognized staple (rice, pasta, potatoes, ...), or null if the
 * ingredient isn't one we have a reference weight for. */
function stapleServingGrams(englishName: string): number | null {
  const name = englishName.toLowerCase();
  for (const [pattern, grams] of STAPLE_SERVING_GRAMS) {
    if (pattern.test(name)) return grams;
  }
  return null;
}

/** Maps a raw unit to a common unit it can be summed under, or null if it doesn't convert. */
function normalizeUnit(rawUnit: string): { unit: string; factor: number } | null {
  const unit = rawUnit.trim().toLowerCase();
  if (COUNT_UNITS.has(unit)) return { unit: 'kom', factor: 1 };
  if (unit in MASS_UNITS) return { unit: 'g', factor: MASS_UNITS[unit] };
  if (unit in VOLUME_UNITS) return { unit: 'ml', factor: VOLUME_UNITS[unit] };
  return null;
}

/**
 * Grocery categories that are conventionally shopped for by volume rather than weight (oils,
 * drinks) — everything else (dairy, produce, meat, ...) defaults to weight, matching how a
 * shopping list is normally read even when the underlying recipe data mixed g and ml.
 */
const VOLUME_PREFERRED_CATEGORIES = new Set<GroceryCategory>(['oils', 'beverages']);

/** Rough grams-per-millilitre density used only to combine a g measurement and an ml measurement
 * of the *same* ingredient into one line — not a precise conversion, just enough to avoid showing
 * "400 g, 800 ml" as two separate lines for one product. Oils are noticeably less dense than
 * water; everything else (dairy, sauces, produce) is close enough to water's 1 g/ml to treat as 1. */
const DENSITY_G_PER_ML: Partial<Record<GroceryCategory, number>> = {
  oils: 0.92,
};
const DEFAULT_DENSITY_G_PER_ML = 1;

/**
 * If an item ended up with both a weight (g) and a volume (ml) measurement — recipes disagree on
 * how they measure the same ingredient (e.g. Greek yogurt as "400 g" in one recipe, "800 ml" in
 * another) — folds them into a single measurement using the category's preferred unit, instead of
 * showing the shopper two numbers for what is really one product to buy.
 */
function combineWeightAndVolume(item: GroceryItem): void {
  const gIndex = item.measurements.findIndex((m) => m.unit === 'g');
  const mlIndex = item.measurements.findIndex((m) => m.unit === 'ml');
  if (gIndex === -1 || mlIndex === -1) return;

  const density = DENSITY_G_PER_ML[item.category] ?? DEFAULT_DENSITY_G_PER_ML;
  const grams = item.measurements[gIndex].amount;
  const milliliters = item.measurements[mlIndex].amount;

  const combined: GroceryMeasurement = VOLUME_PREFERRED_CATEGORIES.has(item.category)
    ? { amount: milliliters + grams / density, unit: 'ml' }
    : { amount: grams + milliliters * density, unit: 'g' };

  item.measurements = [
    combined,
    ...item.measurements.filter((_, index) => index !== gIndex && index !== mlIndex),
  ];
}

/** Capitalizes just the first letter, using that language's own casing rules (e.g. "avokado" -> "Avokado"). */
function capitalize(text: string, locale: Locale): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Capitalizes both translations of an ingredient's name, each with its own language's casing rules. */
function capitalizeName(name: LocalizedString): LocalizedString {
  return { hr: capitalize(name.hr, 'hr'), en: capitalize(name.en, 'en') };
}

/** Rounds up to the nearest 0.5 — the only decimal a displayed amount is allowed to show — and
 * never down, so "2.7" reads as "3", not "2.5". A tiny epsilon absorbs floating-point noise
 * (e.g. an amount that's really exactly 3 but lands on 2.9999999999) so it doesn't round up
 * to the next half unit it doesn't need. */
function roundUpToHalf(amount: number): number {
  const EPSILON = 1e-9;
  return Math.ceil(amount * 2 - EPSILON) / 2;
}

/** "3 g" — rounds up to the nearest 0.5 and omits a blank unit. */
export function formatMeasurement({ amount, unit }: GroceryMeasurement, locale: Locale): string {
  const rounded = roundUpToHalf(amount);
  const displayUnit = translateUnit(unit, rounded, locale);
  return displayUnit.trim() ? `${rounded} ${displayUnit}` : `${rounded}`;
}

/** Joins every measurement line for an item into one display string, e.g. "2 small, 1 medium". */
export function formatMeasurements(measurements: GroceryMeasurement[], locale: Locale): string {
  return measurements.map((m) => formatMeasurement(m, locale)).join(', ');
}

/**
 * Builds a shopping list from a meal plan: scales each recipe's ingredients to the meal's
 * serving count, then merges lines for the same ingredient. Recipes source ingredient names
 * inconsistently ("avocado", "avocados", "hass avocado", ...), so ingredients are grouped by
 * their normalized *displayed* name rather than the raw English source name — that's what the
 * shopper actually compares. Units that describe the same kind of quantity (piece counts and
 * size adjectives like "medium"; weight in g/kg/oz/lb; volume in ml/l/tsp/Tbsp/cup) are converted
 * onto one shared unit and summed into a single measurement, so "1 medium" and "2 kom" of the
 * same ingredient become one "3 kom" line. Units with no common ground with anything else (a
 * bunch, a recipe's "servings", "to taste") stay as their own separate measurement rather than
 * being forced into a number that would misrepresent the ingredient. Groups by category and sorts
 * alphabetically by the displayed name within each category.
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
        const category = ingredient.category ?? DEFAULT_CATEGORY;
        const scaledAmount = ingredient.amount * scale;

        const rawUnit = ingredient.unit.trim().toLowerCase();
        const isServingsUnit = rawUnit === 'serving' || rawUnit === 'servings';
        const servingGrams = isServingsUnit ? stapleServingGrams(ingredient.name.en) : null;

        let mergeUnit: string;
        let mergeAmount: number;
        let displayUnit: string;
        if (servingGrams !== null) {
          mergeUnit = 'g';
          mergeAmount = scaledAmount * servingGrams;
          displayUnit = 'g';
        } else {
          const normalized = normalizeUnit(ingredient.unit);
          mergeUnit = normalized ? normalized.unit : rawUnit;
          mergeAmount = normalized ? scaledAmount * normalized.factor : scaledAmount;
          displayUnit = normalized ? normalized.unit : ingredient.unit;
        }

        let item = merged.get(nameKey);
        if (!item) {
          item = { key: nameKey, name: capitalizeName(ingredient.name), measurements: [], category };
          merged.set(nameKey, item);
        }

        const existingMeasurement = item.measurements.find((m) => {
          const existingNormalized = normalizeUnit(m.unit);
          const existingMergeUnit = existingNormalized ? existingNormalized.unit : m.unit.trim().toLowerCase();
          return existingMergeUnit === mergeUnit;
        });
        if (existingMeasurement) {
          existingMeasurement.amount += mergeAmount;
          existingMeasurement.unit = displayUnit;
        } else {
          item.measurements.push({ amount: mergeAmount, unit: displayUnit });
        }
      }
    }
  }

  const groceryList: GroceryList = {};
  for (const item of merged.values()) {
    combineWeightAndVolume(item);
    const bucket = groceryList[item.category] ?? [];
    bucket.push(item);
    groceryList[item.category] = bucket;
  }

  for (const items of Object.values(groceryList)) {
    items?.sort((a, b) => a.name[locale].localeCompare(b.name[locale]));
  }

  return groceryList;
}
