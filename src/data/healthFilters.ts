import type { HealthCondition } from '../types/common';
import type { Recipe } from '../types/recipe';

/**
 * Per-condition recipe filters. `hashimoto` is intentionally excluded here —
 * it is handled separately via AIP mode (elimination vs. maintenance), not a
 * simple boolean predicate.
 */
export const healthFilters: Record<
  Exclude<HealthCondition, 'hashimoto'>,
  (recipe: Recipe) => boolean
> = {
  diabetes: (recipe) => recipe.nutrition.sugar <= 15 && recipe.nutrition.fiber >= 3,
  hypertension: (recipe) => recipe.nutrition.sodium <= 600,
  // Rough saturated-fat proxy: assume ~40% of total fat is saturated.
  'high-cholesterol': (recipe) => recipe.nutrition.fat * 0.4 <= 5,
  celiac: (recipe) => !recipe.allergens.includes('gluten'),
  ibs: (recipe) => !recipe.tags.includes('high-fodmap'),
  gout: (recipe) => !recipe.tags.includes('high-purine'),
  'kidney-disease': (recipe) => recipe.nutrition.sodium <= 500,
};
