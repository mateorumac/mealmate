import type { ActivityLevel, Goal, Sex } from '../types/common';
import type { NutritionInfo, Recipe } from '../types/recipe';
import type { PlannedMeal } from '../types/plan';
import type { Household } from './household';

/** A profile shape minimal enough to reuse for both the real `Profile` type and lightweight
 * targets elsewhere — only what calorie/protein target math actually needs. */
interface TargetableProfile {
  weightKg: number;
  goal: Goal;
  dailyCalorieTarget: number;
  activityLevel: ActivityLevel;
}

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
 * Grams of protein per kg of bodyweight, by goal. 0.8 g/kg is the standard RDA floor; the
 * goal-driven cases go higher to preserve/build muscle — 1.6 g/kg while cutting calories
 * (lose-weight) and 2.0 g/kg while actively building (gain-muscle), both within the ranges
 * sports-nutrition guidance typically recommends.
 */
const PROTEIN_G_PER_KG: Record<Goal, number> = {
  'lose-weight': 1.6,
  maintain: 0.8,
  'gain-muscle': 2.0,
  'eat-healthier': 0.8,
  'save-time': 0.8,
  unsure: 0.8,
};

/** Modest scale-up on top of the goal-based g/kg figure for more active profiles — training
 * volume raises protein turnover on top of whatever the goal already calls for, so a sedentary
 * and an active person at the same weight/goal shouldn't land on the same target. Kept gentle
 * (5-15%) since the goal multiplier above is already doing most of the work; this isn't a second
 * TDEE-style multiplier the way `ACTIVITY_MULTIPLIERS` is for calories. */
const ACTIVITY_PROTEIN_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.0,
  light: 1.05,
  moderate: 1.1,
  active: 1.15,
};

/** Daily protein target (grams) for a profile, scaled by bodyweight, goal, and activity level. */
export function calculateProteinTarget(profile: { weightKg: number; goal: Goal; activityLevel: ActivityLevel }): number {
  return Math.round(profile.weightKg * PROTEIN_G_PER_KG[profile.goal] * ACTIVITY_PROTEIN_MULTIPLIERS[profile.activityLevel]);
}

/** @deprecated Use dailyCalorieTarget(household) — averaging across the household was the bug
 * this model replaces. Removed once every caller has moved to Household (see Task 9). */
export function averageDailyCalorieTarget(profiles: TargetableProfile[]): number {
  if (profiles.length === 0) return 0;
  return profiles.reduce((sum, p) => sum + p.dailyCalorieTarget, 0) / profiles.length;
}

/** @deprecated Use dailyProteinTarget(household). */
export function averageDailyProteinTarget(profiles: TargetableProfile[]): number {
  if (profiles.length === 0) return 0;
  return profiles.reduce((sum, p) => sum + calculateProteinTarget(p), 0) / profiles.length;
}

/** A plan's calorie total should never exceed its target — except for a profile actively trying
 * to gain weight/muscle, where a modest surplus is the point, capped at 200 kcal so "gaining"
 * doesn't become "no ceiling at all". */
const GAIN_WEIGHT_SURPLUS_CAP = 200;

/** @deprecated Use dailyCalorieCeiling(household). */
export function averageDailyCalorieCeiling(profiles: TargetableProfile[]): number {
  const target = averageDailyCalorieTarget(profiles);
  if (target <= 0) return 0;
  const allowsSurplus = profiles.some((p) => p.goal === 'gain-muscle');
  return target + (allowsSurplus ? GAIN_WEIGHT_SURPLUS_CAP : 0);
}

/** The plan's daily calorie target: the owner's target, full stop — members never dilute it. */
export function dailyCalorieTarget(household: Household): number {
  return household.owner.nutrition.dailyCalorieTarget;
}

/** The plan's daily protein target, computed from the owner's biometrics/goal alone. */
export function dailyProteinTarget(household: Household): number {
  return calculateProteinTarget(household.owner.nutrition);
}

/** Hard daily calorie ceiling: the owner's target, plus a capped surplus if — and only if — the
 * owner (not any member) is trying to gain weight/muscle. See averageDailyCalorieCeiling's older
 * "any profile" behavior, which this deliberately changes. */
export function dailyCalorieCeiling(household: Household): number {
  const target = dailyCalorieTarget(household);
  if (target <= 0) return 0;
  const allowsSurplus = household.owner.nutrition.goal === 'gain-muscle';
  return target + (allowsSurplus ? GAIN_WEIGHT_SURPLUS_CAP : 0);
}

/**
 * Target (calories or grams) for one meal slot, given what's already been consumed today and
 * how many slots — including this one — are left to fill. Spreading the *remaining* budget
 * across the *remaining* slots (rather than every slot independently chasing a flat
 * daily-total/meal-count average) lets a later pick compensate for an earlier one that ran
 * under or over, instead of letting that drift compound across the whole day.
 */
export function remainingTargetPerSlot(
  dailyTarget: number,
  consumedSoFar: number,
  remainingSlotsIncludingThis: number,
): number {
  if (remainingSlotsIncludingThis <= 0) return 0;
  return Math.max(0, (dailyTarget - consumedSoFar) / remainingSlotsIncludingThis);
}

/**
 * Sums nutrition across a day's planned meals for the profile eating the plan.
 *
 * `recipe.nutrition` is already per-serving (one portion), and a plan gives the
 * profile exactly one portion per meal — so each meal always contributes exactly
 * one serving's worth of nutrition, regardless of `meal.servings`. `meal.servings`
 * tracks the *household's* batch size (how many people the recipe is cooked for,
 * used to scale ingredient quantities for the grocery list — see
 * `groceryAggregator.ts`) and must never scale the per-person calorie/macro total,
 * or the total silently drifts whenever a recipe's default yield differs from the
 * household size (e.g. a 6-serving recipe cooked for a 2-person household would
 * otherwise get counted at 1/3 of its real calories).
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
    totals.calories += recipe.nutrition.calories;
    totals.protein += recipe.nutrition.protein;
    totals.carbs += recipe.nutrition.carbs;
    totals.fat += recipe.nutrition.fat;
    totals.fiber += recipe.nutrition.fiber;
    totals.sugar += recipe.nutrition.sugar;
    totals.sodium += recipe.nutrition.sodium;
  }

  return totals;
}
