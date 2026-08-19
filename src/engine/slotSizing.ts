import type { MealType } from '../types/common';
import type { Recipe } from '../types/recipe';

/** A snack candidate above this calorie count is filtered out unless it's the only option for
 * the slot — recipe data tags plenty of full entrees (nachos, wraps, tostadas...) with 'snack'
 * alongside 'lunch'/'dinner' because the source data conflates "appetizer/fingerfood" with
 * "snack", but a 600-900 calorie dish is a meal, not a snack. Shared between the plan generator
 * and the manual swap sheet so both apply the same realism cutoff. */
export const SNACK_MAX_CALORIES = 400;

/** Narrows a pool of already-mealType-filtered candidates to snack-sized ones, falling back to
 * the unfiltered pool if that leaves nothing (a less-than-ideal snack beats no snack at all). */
export function preferSnackSized(pool: Recipe[], mealType: MealType): Recipe[] {
  if (mealType !== 'snack') return pool;
  const snackSized = pool.filter((r) => r.nutrition.calories <= SNACK_MAX_CALORIES);
  return snackSized.length > 0 ? snackSized : pool;
}
