import type { Profile } from '../types/account';
import type { Cuisine, MealType } from '../types/common';
import type { Recipe } from '../types/recipe';

const QUICK_MEAL_MINUTES = 30;
const INVOLVED_MEAL_MINUTES = 45;
/** Remaining calories (after protein) split this way between carbs and fat when checking macro
 * alignment — a standard moderate-carb balance, not a hard rule. */
const TARGET_CARB_SHARE = 0.6;
const TARGET_FAT_SHARE = 0.4;
const MACRO_ALIGNMENT_TOLERANCE = 0.25;
/** A recipe blowing well past its slot's calorie budget is discouraged, not just
 * under-rewarded — this is what actually keeps a handful of big picks from pushing a whole
 * day well over target even when every individual pick looked "close enough". */
const CALORIE_OVERSHOOT_RATIO = 1.5;

function totalTime(recipe: Recipe): number {
  return recipe.prepTime + recipe.cookTime;
}

/** Average of profiles' liking for this recipe's cuisine (0..1.5). */
function cuisinePreferenceScore(recipe: Recipe, profiles: Profile[]): number {
  if (profiles.length === 0) return 0;
  const matches = profiles.filter((p) => p.cuisinePreferences.includes(recipe.cuisine)).length;
  return (matches / profiles.length) * 1.5;
}

/** Average fraction of a profile's preferred flavors present on the recipe (0..1). */
function flavorPreferenceScore(recipe: Recipe, profiles: Profile[]): number {
  const withPrefs = profiles.filter((p) => p.flavorPreferences.length > 0);
  if (withPrefs.length === 0) return 0;
  const fractions = withPrefs.map((p) => {
    const matched = p.flavorPreferences.filter((flavor) =>
      recipe.flavorProfile.includes(flavor),
    ).length;
    return matched / p.flavorPreferences.length;
  });
  return fractions.reduce((a, b) => a + b, 0) / fractions.length;
}

/**
 * Scores a candidate recipe for a specific day/mealType slot. Higher is better.
 * `usedCuisinesLast3Days` should include cuisines from the plan being built so
 * far (last 3 days) to discourage repetition. `dayOfWeek` is Monday-first
 * (0 = Monday .. 6 = Sunday), matching `AccountSettings.planStartDay`.
 *
 * `calorieTarget`/`proteinTarget` are this *specific slot's* targets, not a flat daily average —
 * callers compute them from the remaining daily budget divided by the remaining slots (see
 * `remainingTargetPerSlot` in nutritionCalculator), so a slot picked later in the day can
 * compensate for earlier picks that ran under or over, instead of every slot independently
 * chasing the same static number and letting drift compound across the day.
 */
export function scoreRecipe(
  recipe: Recipe,
  profiles: Profile[],
  usedCuisinesLast3Days: Set<Cuisine>,
  mealType: MealType,
  dayOfWeek: number,
  calorieTarget: number,
  proteinTarget: number,
): number {
  let score = 0;

  // Preference match
  if (profiles.some((p) => p.likedRecipeIds.includes(recipe.id))) score += 3;
  score += cuisinePreferenceScore(recipe, profiles);
  score += flavorPreferenceScore(recipe, profiles);

  // Calorie alignment: graduated by closeness rather than a single pass/fail tolerance, and
  // outright discouraged (not just unrewarded) once a recipe blows well past the budget — this
  // is the main lever that keeps the day's actual total near the target instead of just
  // "usually somewhere in the neighborhood".
  if (calorieTarget > 0) {
    const diff = Math.abs(recipe.nutrition.calories - calorieTarget) / calorieTarget;
    if (diff <= 0.1) score += 4;
    else if (diff <= 0.25) score += 2;
    else if (diff <= 0.4) score += 0.8;
    if (recipe.nutrition.calories > calorieTarget * CALORIE_OVERSHOOT_RATIO) score -= 2;
  }

  // Protein target: reward meeting or exceeding the slot's protein target rather than only
  // rewarding closeness — under-shooting protein is worse than a little extra, so this isn't
  // symmetric the way the calorie-alignment check above is.
  if (proteinTarget > 0) {
    if (recipe.nutrition.protein >= proteinTarget) score += 2;
    else if (recipe.nutrition.protein >= proteinTarget * 0.75) score += 1;
  }

  // Macro balance: once protein is accounted for, the remaining calories should land roughly on
  // a moderate carb/fat split — catches recipes that are technically high-protein but otherwise
  // lopsided (e.g. almost all fat).
  if (calorieTarget > 0) {
    const remainingCalories = Math.max(0, calorieTarget - recipe.nutrition.protein * 4);
    const targetCarbCals = remainingCalories * TARGET_CARB_SHARE;
    const targetFatCals = remainingCalories * TARGET_FAT_SHARE;
    const carbCals = recipe.nutrition.carbs * 4;
    const fatCals = recipe.nutrition.fat * 9;
    const carbDiff = targetCarbCals > 0 ? Math.abs(carbCals - targetCarbCals) / targetCarbCals : 0;
    const fatDiff = targetFatCals > 0 ? Math.abs(fatCals - targetFatCals) / targetFatCals : 0;
    if (carbDiff <= MACRO_ALIGNMENT_TOLERANCE) score += 0.5;
    if (fatDiff <= MACRO_ALIGNMENT_TOLERANCE) score += 0.5;
  }

  // User's own recipes: weighted heavier than everything else (including the "liked" bonus
  // above) — they put it in themselves because they love it. It still passes through every
  // other check here (goal/macro/prep-time alignment etc.), so a poor fit for this slot or day
  // still loses ground to it, just from a higher starting point.
  if (recipe.isUserRecipe) score += 4;

  // Hashimoto boost
  if (profiles.some((p) => p.healthConditions.includes('hashimoto'))) {
    if (recipe.seleniumRich) score += 1;
    if (recipe.omega3Rich) score += 1;
    if (recipe.inflammatoryScore < -0.3) score += 1;
  }

  // Picky eater bonus
  if (recipe.isPickyEaterSafe && profiles.some((p) => p.pickiness !== 'normal')) {
    score += 1.5;
  }

  // Prep time match
  if (profiles.some((p) => Math.abs(totalTime(recipe) - p.preferredPrepTime) <= 10)) {
    score += 1;
  }

  // Weekday / weekend bonus (0-4 = Mon-Fri, 5-6 = weekend)
  const isWeekday = dayOfWeek >= 0 && dayOfWeek <= 4;
  if (isWeekday && totalTime(recipe) < QUICK_MEAL_MINUTES) score += 0.5;
  if (!isWeekday && totalTime(recipe) >= INVOLVED_MEAL_MINUTES) score += 0.5;

  // Variety penalty
  if (usedCuisinesLast3Days.has(recipe.cuisine)) score -= 1.5;

  // Randomization tie-breaker
  score += Math.random() * 0.8;

  void mealType; // meal-type filtering happens upstream; kept for future slot-specific tuning

  return score;
}
