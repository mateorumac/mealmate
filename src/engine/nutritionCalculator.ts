import type { ActivityLevel, Goal, Sex } from '../types/common';
import type { NutritionInfo, Recipe } from '../types/recipe';
import type { PlannedMeal } from '../types/plan';

/** TDEE = BMR × activity multiplier — from sedentary (little/no exercise) to active (6-7x/week). */
const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

/** Calorie adjustment layered on top of TDEE to move toward the user's goal. */
const GOAL_CALORIE_ADJUSTMENT: Record<Goal, number> = {
  'lose-weight': -500,
  maintain: 0,
  'gain-muscle': 300,
  'eat-healthier': 0,
  'save-time': 0,
  unsure: 0,
};

const MIN_CALORIE_TARGET = 1200;

/** Mifflin-St Jeor basal metabolic rate. 'other' uses the average of the male/female offsets. */
function calculateBMR(sex: Sex, weightKg: number, heightCm: number, age: number): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  if (sex === 'male') return base + 5;
  if (sex === 'female') return base - 161;
  return base + (5 + -161) / 2;
}

export interface CalorieTargetParams {
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: Goal;
}

/**
 * Estimates a daily calorie target from real biometrics (Mifflin-St Jeor BMR × activity
 * multiplier), adjusted for the user's goal. This is a starting point — the UI always lets
 * the user override the computed number, since no formula accounts for everything.
 */
export function calculateCalorieTarget(params: CalorieTargetParams): number {
  const bmr = calculateBMR(params.sex, params.weightKg, params.heightCm, params.age);
  const tdee = bmr * ACTIVITY_MULTIPLIERS[params.activityLevel];
  const target = tdee + GOAL_CALORIE_ADJUSTMENT[params.goal];
  return Math.max(MIN_CALORIE_TARGET, Math.round(target / 10) * 10);
}

/**
 * Sums nutrition across a day's planned meals, scaling each recipe's
 * per-serving nutrition by the meal's serving count.
 */
export function calculateDailyTotals(
  meals: PlannedMeal[],
  recipes: Recipe[],
): NutritionInfo {
  const totals: NutritionInfo = {
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fiber: 0,
    sugar: 0,
    sodium: 0,
  };

  for (const meal of meals) {
    const recipe = recipes.find((r) => r.id === meal.recipeId);
    if (!recipe) continue;
    const factor = meal.servings / recipe.servings;
    totals.calories += recipe.nutrition.calories * factor;
    totals.protein += recipe.nutrition.protein * factor;
    totals.carbs += recipe.nutrition.carbs * factor;
    totals.fat += recipe.nutrition.fat * factor;
    totals.fiber += recipe.nutrition.fiber * factor;
    totals.sugar += recipe.nutrition.sugar * factor;
    totals.sodium += recipe.nutrition.sodium * factor;
  }

  return totals;
}
