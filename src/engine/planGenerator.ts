import { format } from 'date-fns';
import { nanoid } from 'nanoid';
import { getWeekDates } from '../utils/dates';
import { filterRecipes } from './recipeFilter';
import { scoreRecipe } from './recipeScorer';
import { shouldRelaxHistory } from './varietyEngine';
import { calculateDailyTotals } from './nutritionCalculator';
import type { Account, Profile } from '../types/account';
import type { Cuisine, MealType } from '../types/common';
import type { DayPlan, MealPlan, PlannedMeal } from '../types/plan';
import type { Recipe } from '../types/recipe';

const MAX_CUISINE_REPEATS_PER_WEEK = 3;
const CALORIE_TOLERANCE = 0.25;

/** Meal slots for a day, in serving order, derived from the account's mealsPerDay setting. */
function getMealSlots(mealsPerDay: number): MealType[] {
  if (mealsPerDay <= 1) return ['dinner'];
  if (mealsPerDay === 2) return ['lunch', 'dinner'];
  const slots: MealType[] = ['breakfast', 'lunch', 'dinner'];
  for (let extra = 3; extra < mealsPerDay; extra++) slots.push('snack');
  return slots;
}

/** Most restrictive Hashimoto mode across profiles: strict beats moderate beats none. */
function resolveHashimotoMode(profiles: Profile[]): 'strict' | 'moderate' | undefined {
  if (profiles.some((p) => p.hashimotoMode === 'strict')) return 'strict';
  if (profiles.some((p) => p.hashimotoMode === 'moderate')) return 'moderate';
  return undefined;
}

function resolveReintroducedFoods(profiles: Profile[]): string[] {
  return [...new Set(profiles.flatMap((p) => p.reintroducedFoods ?? []))];
}

/** Cuisines used across the last 3 days already built into the plan (for variety scoring). */
function cuisinesUsedInLastDays(days: DayPlan[], recipesById: Map<string, Recipe>, lookback: number): Set<Cuisine> {
  const recent = days.slice(-lookback);
  const cuisines = new Set<Cuisine>();
  for (const day of recent) {
    for (const meal of day.meals) {
      const recipe = recipesById.get(meal.recipeId);
      if (recipe) cuisines.add(recipe.cuisine);
    }
  }
  return cuisines;
}

/** Picks the best-scoring candidate for a slot, excluding already-used recipes when possible. */
function pickBestCandidate(
  candidatePool: Recipe[],
  mealType: MealType,
  usedRecipeIds: Set<string>,
  profiles: Profile[],
  usedCuisinesLast3Days: Set<Cuisine>,
  dayOfWeek: number,
  mealsPerDay: number,
): Recipe | null {
  const forMealType = candidatePool.filter((r) => r.mealType.includes(mealType));
  const unused = forMealType.filter((r) => !usedRecipeIds.has(r.id));
  const pool = unused.length > 0 ? unused : forMealType; // allow repeats only if the pool is exhausted
  if (pool.length === 0) return null;

  let best: Recipe | null = null;
  let bestScore = -Infinity;
  for (const recipe of pool) {
    const score = scoreRecipe(recipe, profiles, usedCuisinesLast3Days, mealType, dayOfWeek, mealsPerDay);
    if (score > bestScore) {
      bestScore = score;
      best = recipe;
    }
  }
  return best;
}

/** Swaps out meals whose cuisine appears more than MAX_CUISINE_REPEATS_PER_WEEK times. */
function enforceCuisineVariety(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
): void {
  const cuisineCounts = new Map<Cuisine, number>();
  const usedIds = new Set<string>();
  for (const day of days) {
    for (const meal of day.meals) {
      const recipe = recipesById.get(meal.recipeId);
      if (!recipe) continue;
      usedIds.add(recipe.id);
      cuisineCounts.set(recipe.cuisine, (cuisineCounts.get(recipe.cuisine) ?? 0) + 1);
    }
  }

  for (const day of days) {
    for (const meal of day.meals) {
      if (meal.locked) continue;
      const recipe = recipesById.get(meal.recipeId);
      if (!recipe) continue;
      const count = cuisineCounts.get(recipe.cuisine) ?? 0;
      if (count <= MAX_CUISINE_REPEATS_PER_WEEK) continue;

      const replacement = candidatePool.find(
        (candidate) =>
          candidate.mealType.includes(meal.mealType) &&
          !usedIds.has(candidate.id) &&
          (cuisineCounts.get(candidate.cuisine) ?? 0) < MAX_CUISINE_REPEATS_PER_WEEK,
      );
      if (!replacement) continue;

      cuisineCounts.set(recipe.cuisine, count - 1);
      cuisineCounts.set(replacement.cuisine, (cuisineCounts.get(replacement.cuisine) ?? 0) + 1);
      usedIds.delete(recipe.id);
      usedIds.add(replacement.id);
      recipesById.set(replacement.id, replacement);
      meal.recipeId = replacement.id;
    }
  }
}

/** Warns (does not block) when a day's calorie total drifts too far from the group's target. */
function warnOnCalorieDrift(days: DayPlan[], profiles: Profile[], recipes: Recipe[]): void {
  if (profiles.length === 0) return;
  const target = profiles.reduce((sum, p) => sum + p.dailyCalorieTarget, 0) / profiles.length;
  if (target <= 0) return;

  for (const day of days) {
    const totals = calculateDailyTotals(day.meals, recipes);
    const diff = Math.abs(totals.calories - target) / target;
    if (diff > CALORIE_TOLERANCE) {
      console.warn(
        `[planGenerator] ${day.date}: calorie total ${Math.round(totals.calories)} is more than ${CALORIE_TOLERANCE * 100}% off the ${Math.round(target)} target.`,
      );
    }
  }
}

/**
 * Generates a full 7-day meal plan for the given profiles, respecting their
 * combined dietary/health constraints, scoring candidates for preference and
 * variety, and avoiding recent history and within-week repeats.
 *
 * `profiles[0]` is treated as the plan's owning profile (`MealPlan.profileId`).
 *
 * `weekStart` pins the first day of the generated window — callers resolve
 * the anchor (e.g. today vs. the account's configured start day) via
 * `resolveWeekStart` before calling in.
 */
export function generateWeeklyPlan(
  account: Account,
  profiles: Profile[],
  allRecipes: Recipe[],
  recentRecipeIds: Set<string>,
  weekStart: Date,
): MealPlan {
  if (profiles.length === 0) {
    throw new Error('generateWeeklyPlan requires at least one profile');
  }

  const hashimotoMode = resolveHashimotoMode(profiles);
  const reintroducedFoods = resolveReintroducedFoods(profiles);
  const mealSlots = getMealSlots(account.settings.mealsPerDay);

  let candidatePool = filterRecipes(allRecipes, profiles, recentRecipeIds, hashimotoMode, reintroducedFoods);
  if (shouldRelaxHistory(candidatePool, mealSlots)) {
    // Relax the history exclusion entirely (equivalent to shrinking the lookback window)
    // rather than re-deriving a 7-day set here, since only the pre-filtered ID set is available.
    candidatePool = filterRecipes(allRecipes, profiles, new Set(), hashimotoMode, reintroducedFoods);
  }

  const recipesById = new Map(candidatePool.map((r) => [r.id, r]));
  const weekDates = getWeekDates(weekStart);
  const usedRecipeIds = new Set<string>();
  const days: DayPlan[] = [];

  weekDates.forEach((date, dayOfWeek) => {
    const usedCuisinesLast3Days = cuisinesUsedInLastDays(days, recipesById, 3);
    const meals: PlannedMeal[] = [];

    for (const mealType of mealSlots) {
      const recipe = pickBestCandidate(
        candidatePool,
        mealType,
        usedRecipeIds,
        profiles,
        usedCuisinesLast3Days,
        dayOfWeek,
        account.settings.mealsPerDay,
      );
      if (!recipe) continue;

      usedRecipeIds.add(recipe.id);
      meals.push({
        id: nanoid(),
        recipeId: recipe.id,
        mealType,
        servings: account.settings.numberOfPeople,
        locked: false,
      });
    }

    days.push({ date: format(date, 'yyyy-MM-dd'), meals });
  });

  enforceCuisineVariety(days, candidatePool, recipesById);

  const allRecipesForNutrition = [...recipesById.values()];
  warnOnCalorieDrift(days, profiles, allRecipesForNutrition);

  return {
    id: nanoid(),
    profileId: profiles[0].id,
    weekStartDate: format(weekDates[0], 'yyyy-MM-dd'),
    days,
    createdAt: new Date().toISOString(),
  };
}
