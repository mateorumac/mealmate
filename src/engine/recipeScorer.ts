import type { Profile } from '../types/account';
import type { Cuisine, MealType } from '../types/common';
import type { Recipe } from '../types/recipe';

const QUICK_MEAL_MINUTES = 30;
const INVOLVED_MEAL_MINUTES = 45;
const CALORIE_ALIGNMENT_TOLERANCE = 0.15;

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

function averageCalorieTargetPerMeal(profiles: Profile[], mealsPerDay: number): number {
  if (profiles.length === 0 || mealsPerDay <= 0) return 0;
  const avgDaily =
    profiles.reduce((sum, p) => sum + p.dailyCalorieTarget, 0) / profiles.length;
  return avgDaily / mealsPerDay;
}

/**
 * Scores a candidate recipe for a specific day/mealType slot. Higher is better.
 * `usedCuisinesLast3Days` should include cuisines from the plan being built so
 * far (last 3 days) to discourage repetition. `dayOfWeek` is Monday-first
 * (0 = Monday .. 6 = Sunday), matching `AccountSettings.planStartDay`.
 */
export function scoreRecipe(
  recipe: Recipe,
  profiles: Profile[],
  usedCuisinesLast3Days: Set<Cuisine>,
  mealType: MealType,
  dayOfWeek: number,
  mealsPerDay = 3,
): number {
  let score = 0;

  // Preference match
  if (profiles.some((p) => p.likedRecipeIds.includes(recipe.id))) score += 3;
  score += cuisinePreferenceScore(recipe, profiles);
  score += flavorPreferenceScore(recipe, profiles);

  // Nutritional alignment
  const target = averageCalorieTargetPerMeal(profiles, mealsPerDay);
  if (target > 0) {
    const diff = Math.abs(recipe.nutrition.calories - target) / target;
    if (diff <= CALORIE_ALIGNMENT_TOLERANCE) score += 2;
  }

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
