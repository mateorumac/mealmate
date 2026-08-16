import type { HistoryEntry } from '../types/plan';
import type { MealType } from '../types/common';
import type { Recipe } from '../types/recipe';

const MIN_POOL_SIZE = 5;

/** Returns the set of recipe IDs used within the last `days` days. */
export function getExcludedRecipeIds(history: HistoryEntry[], days: number): Set<string> {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const ids = history
    .filter((entry) => new Date(entry.date).getTime() >= cutoff)
    .map((entry) => entry.recipeId);
  return new Set(ids);
}

/**
 * True if any of the given meal types has fewer than 5 candidates in the
 * pool — signals that history exclusion should be relaxed (14 days -> 7 days).
 */
export function shouldRelaxHistory(candidatePool: Recipe[], mealTypes: MealType[]): boolean {
  return mealTypes.some((mealType) => {
    const count = candidatePool.filter((recipe) => recipe.mealType.includes(mealType)).length;
    return count < MIN_POOL_SIZE;
  });
}
