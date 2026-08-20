import { format } from 'date-fns';
import { nanoid } from 'nanoid';
import { getWeekDates } from '../utils/dates';
import { toEngineRecipes } from './customRecipeAdapter';
import { householdSignature } from './household';
import { filterRecipes, passesHardConstraints } from './recipeFilter';
import { scoreRecipe } from './recipeScorer';
import { preferSnackSized, SNACK_MAX_CALORIES } from './slotSizing';
import { shouldRelaxHistory } from './varietyEngine';
import {
  dailyCalorieCeiling,
  dailyCalorieTarget,
  dailyProteinTarget,
  calculateDailyTotals,
  remainingTargetPerSlot,
} from './nutritionCalculator';
import type { Household } from './household';
import type { Profile } from '../types/account';
import type { Cuisine, MealType } from '../types/common';
import type { CustomRecipe } from '../types/customRecipe';
import type { DayPlan, MealPlan, PlannedMeal } from '../types/plan';
import type { Recipe } from '../types/recipe';

const MAX_CUISINE_REPEATS_PER_WEEK = 3;
const CALORIE_TOLERANCE = 0.25;
/** Minimum number of days before a recipe used earlier in the week is allowed to repeat, once
 * the day's unused candidates for that meal type run out (e.g. used Tuesday -> earliest repeat
 * is Friday). Same-day repeats are always blocked outright, regardless of this gap. */
const MIN_REPEAT_GAP_DAYS = 3;
/** Breakfast recipes above either threshold are filtered out unless the plan should stay
 * calorie-dense (see shouldAllowCalorieDenseBreakfasts) — a positive inflammatory score signals
 * pro-inflammatory ingredients (sugar, white flour, fried food, ...), and a low protein share of
 * calories catches things like sugary pastries that aren't flagged as inflammatory but are still
 * a poor way to start the day. */
const BREAKFAST_MAX_INFLAMMATORY_SCORE = 0.15;
const BREAKFAST_MAX_SUGAR_GRAMS = 20;
const BREAKFAST_MIN_PROTEIN_CALORIE_SHARE = 0.15;

/** Meal slots for a day, in serving order, derived from the account's mealsPerDay setting.
 * Snacks are woven between the anchor meals rather than tacked on at the end, so the day reads
 * breakfast → snack → lunch → snack → dinner instead of breakfast/lunch/dinner/snack/snack.
 * mealsPerDay <= 2 is a legacy fallback for accounts with an old stored value — the setting UI
 * no longer offers fewer than 3. */
function getMealSlots(mealsPerDay: number): MealType[] {
  if (mealsPerDay <= 2) return ['lunch', 'dinner'];
  if (mealsPerDay === 3) return ['breakfast', 'lunch', 'dinner'];
  if (mealsPerDay === 4) return ['breakfast', 'lunch', 'snack', 'dinner'];
  return ['breakfast', 'snack', 'lunch', 'snack', 'dinner'];
}

/** Most restrictive Hashimoto mode across profiles: strict beats moderate beats none. Exported so
 * UI code needing the same household-wide mode (PlanPage's conflict diagnosis, SwapSheet's
 * candidate filtering) shares this single definition instead of each keeping its own copy that
 * can silently drift from the engine's actual behavior. */
export function resolveHashimotoMode(profiles: Profile[]): 'strict' | 'moderate' | undefined {
  if (profiles.some((p) => p.hashimotoMode === 'strict')) return 'strict';
  if (profiles.some((p) => p.hashimotoMode === 'moderate')) return 'moderate';
  return undefined;
}

/** One-notch-at-a-time relaxations of the Hashimoto/AIP restriction, most restrictive first —
 * used only as a last resort when a slot has no candidates at all under the profile's actual
 * setting (see `fallbackHashimotoModes` and the `tiers` fallback chain in `pickBestCandidate`).
 * Allergens and diet (vegan/vegetarian/etc.) are never relaxed — those aren't a "the plan looks
 * a bit worse" trade-off the way AIP strictness is. */
function fallbackHashimotoModes(mode: 'strict' | 'moderate' | undefined): ('strict' | 'moderate' | undefined)[] {
  if (mode === 'strict') return ['moderate', undefined];
  if (mode === 'moderate') return [undefined];
  return [];
}

/** Union of every reintroduced food across profiles — exported for the same reason as
 * `resolveHashimotoMode` above. */
export function resolveReintroducedFoods(profiles: Profile[]): string[] {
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

/** Owner-only, matching the calorie-ceiling surplus rule above: only the owner's own goal grants
 * calorie-dense breakfasts, not "any household member is gaining". */
function shouldAllowCalorieDenseBreakfasts(household: Household): boolean {
  return household.owner.nutrition.goal === 'gain-muscle';
}

/** A breakfast recipe is "healthy" when it isn't pro-inflammatory, isn't high-sugar, and isn't
 * mostly empty calories (low protein relative to total calories). Only applied to the breakfast
 * slot — the same recipe can still be picked for lunch/dinner/snack unfiltered. */
function isHealthyBreakfast(recipe: Recipe): boolean {
  if (recipe.inflammatoryScore > BREAKFAST_MAX_INFLAMMATORY_SCORE) return false;
  if (recipe.nutrition.sugar > BREAKFAST_MAX_SUGAR_GRAMS) return false;
  if (recipe.nutrition.calories > 0) {
    const proteinShare = (recipe.nutrition.protein * 4) / recipe.nutrition.calories;
    if (proteinShare < BREAKFAST_MIN_PROTEIN_CALORIE_SHARE) return false;
  }
  return true;
}

/**
 * Finds the candidate pool for one slot, falling back through progressively looser tiers rather
 * than ever leaving a slot unfilled. Within a tier, a breakfast slot prefers "healthy" candidates
 * (see `isHealthyBreakfast`) and a snack slot prefers realistically snack-sized candidates (see
 * `SNACK_MAX_CALORIES`), but each falls back to the unfiltered set from the *same* tier before
 * giving up on the tier entirely — an oversized snack beats no snack at all. Only once a tier has
 * zero candidates matching the meal type does the next (more permissive) tier get tried. `tiers[0]`
 * is the profile's actual settings; later tiers relax Hashimoto/AIP strictness one notch at a time
 * (see `fallbackHashimotoModes`) — allergens and diet are never relaxed, since every tier is still
 * built from a `filterRecipes` pass that enforces them.
 */
function candidatesForSlot(
  tiers: Recipe[][],
  mealType: MealType,
  usedThisDay: Set<string>,
  allowCalorieDenseBreakfasts: boolean,
): Recipe[] {
  for (const tier of tiers) {
    const base = tier.filter((r) => r.mealType.includes(mealType) && !usedThisDay.has(r.id));
    if (base.length === 0) continue;
    if (mealType === 'breakfast' && !allowCalorieDenseBreakfasts) {
      const healthy = base.filter((r) => isHealthyBreakfast(r));
      if (healthy.length > 0) return healthy;
    }
    if (mealType === 'snack') {
      const snackSized = base.filter((r) => r.nutrition.calories <= SNACK_MAX_CALORIES);
      if (snackSized.length > 0) return snackSized;
    }
    return base;
  }
  return [];
}

/**
 * Picks the best-scoring candidate for a slot.
 *
 * Candidates already used elsewhere *that same day* are always excluded (`usedThisDay`) — a
 * recipe never appears twice in one day. Beyond that, a recipe never-yet-used this week is
 * always preferred; only once that runs out does a recipe get reused, and even then one that's
 * been used within the last `MIN_REPEAT_GAP_DAYS` days is avoided if a further-out option
 * exists, so repeats stay spread out across the week instead of clustering.
 *
 * `calorieBudget` is a hard ceiling, not a preference: whatever's left of the day's calorie
 * ceiling (see `averageDailyCalorieCeiling`) after every meal already placed today. A candidate
 * that would push the day over it is excluded whenever any candidate exists that wouldn't —
 * "aim close to calorieTarget" is a scoring preference among safe options, staying under budget
 * is not negotiable. Only when *every* candidate for the slot would violate it (the day's budget
 * is already effectively spent, usually because of locked meals) does the smallest-calorie
 * option get picked instead, to minimize the unavoidable overage rather than leave the slot
 * empty.
 */
function pickBestCandidate(
  tiers: Recipe[][],
  mealType: MealType,
  usedThisDay: Set<string>,
  lastUsedDay: Map<string, number>,
  profiles: Profile[],
  usedCuisinesLast3Days: Set<Cuisine>,
  dayOfWeek: number,
  calorieTarget: number,
  proteinTarget: number,
  calorieBudget: number,
  allowCalorieDenseBreakfasts: boolean,
): Recipe | null {
  const forMealType = candidatesForSlot(tiers, mealType, usedThisDay, allowCalorieDenseBreakfasts);
  if (forMealType.length === 0) return null;

  const withinBudget = forMealType.filter((r) => r.nutrition.calories <= calorieBudget);
  if (withinBudget.length === 0) {
    return forMealType.reduce((min, r) => (r.nutrition.calories < min.nutrition.calories ? r : min));
  }

  const neverUsed = withinBudget.filter((r) => !lastUsedDay.has(r.id));
  const pastCooldown = withinBudget.filter((r) => {
    const last = lastUsedDay.get(r.id);
    return last === undefined || dayOfWeek - last >= MIN_REPEAT_GAP_DAYS;
  });
  // Prefer a recipe never used this week; if none remain, prefer one whose last use is far
  // enough back; only reuse something more recent than that as a last resort.
  const pool = neverUsed.length > 0 ? neverUsed : pastCooldown.length > 0 ? pastCooldown : withinBudget;

  let best: Recipe | null = null;
  let bestScore = -Infinity;
  for (const recipe of pool) {
    const score = scoreRecipe(
      recipe,
      profiles,
      usedCuisinesLast3Days,
      mealType,
      dayOfWeek,
      calorieTarget,
      proteinTarget,
    );
    if (score > bestScore) {
      bestScore = score;
      best = recipe;
    }
  }
  return best;
}

/** Swaps out meals whose cuisine appears more than MAX_CUISINE_REPEATS_PER_WEEK times, replacing
 * each with the best-scoring eligible alternative for that slot — not just the first one that
 * satisfies the cuisine cap — so this pass can't undo the calorie/protein balancing generation
 * just did by swapping in whatever recipe happens to come first in the pool. */
function enforceCuisineVariety(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
  household: Household,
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

  const dailyCalTarget = dailyCalorieTarget(household);
  const dailyProtTarget = dailyProteinTarget(household);
  const dailyCalCeiling = dailyCalorieCeiling(household);

  days.forEach((day, dayOfWeek) => {
    const usedCuisinesLast3Days = cuisinesUsedInLastDays(days.slice(0, dayOfWeek), recipesById, 3);

    for (const meal of day.meals) {
      if (meal.locked) continue;
      const recipe = recipesById.get(meal.recipeId);
      if (!recipe) continue;
      // A custom recipe defaults to cuisine 'international' (see customRecipeAdapter) — a very
      // common bucket other recipes share, so it would otherwise get bumped by this pass almost
      // as often as it's picked, undermining the heavy weight the scorer just gave it.
      if (recipe.isUserRecipe) continue;
      const count = cuisineCounts.get(recipe.cuisine) ?? 0;
      if (count <= MAX_CUISINE_REPEATS_PER_WEEK) continue;

      const eligible = preferSnackSized(
        candidatePool.filter(
          (candidate) =>
            candidate.mealType.includes(meal.mealType) &&
            !usedIds.has(candidate.id) &&
            (cuisineCounts.get(candidate.cuisine) ?? 0) < MAX_CUISINE_REPEATS_PER_WEEK,
        ),
        meal.mealType,
      );
      if (eligible.length === 0) continue;

      // Same "remaining budget" targeting as generation and swap: this slot's target is the
      // day's total minus what its other meals already contribute.
      const otherMealsTotals = day.meals
        .filter((m) => m.id !== meal.id)
        .reduce(
          (totals, m) => {
            const r = recipesById.get(m.recipeId);
            if (!r) return totals;
            return { calories: totals.calories + r.nutrition.calories, protein: totals.protein + r.nutrition.protein };
          },
          { calories: 0, protein: 0 },
        );
      const calorieTarget = remainingTargetPerSlot(dailyCalTarget, otherMealsTotals.calories, 1);
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, otherMealsTotals.protein, 1);
      // Same hard ceiling as generation: don't let a cuisine-variety swap push the day over
      // budget when an eligible option exists that wouldn't.
      const calorieBudget = dailyCalCeiling - otherMealsTotals.calories;
      const withinBudget = eligible.filter((r) => r.nutrition.calories <= calorieBudget);
      const scoringPool = withinBudget.length > 0 ? withinBudget : eligible;

      let replacement: Recipe | null = null;
      let bestScore = -Infinity;
      for (const candidate of scoringPool) {
        const score = scoreRecipe(candidate, household.all, usedCuisinesLast3Days, meal.mealType, dayOfWeek, calorieTarget, proteinTarget);
        if (score > bestScore) {
          bestScore = score;
          replacement = candidate;
        }
      }
      if (!replacement) continue;

      cuisineCounts.set(recipe.cuisine, count - 1);
      cuisineCounts.set(replacement.cuisine, (cuisineCounts.get(replacement.cuisine) ?? 0) + 1);
      usedIds.delete(recipe.id);
      usedIds.add(replacement.id);
      recipesById.set(replacement.id, replacement);
      meal.recipeId = replacement.id;
    }
  });
}

/** A day whose total is off by more than this fraction of the target gets one repair attempt
 * (see `repairDayCalorieDrift`) — below this, normal day-to-day variance is left alone rather
 * than chasing an exact number every single day. */
const REPAIR_THRESHOLD = 0.2;

/**
 * Final pass: for any day still off target by more than REPAIR_THRESHOLD after generation and
 * cuisine-variety enforcement, tries swapping its single worst-fitting unlocked meal (the one
 * furthest from an even per-meal share of the target) for a better-scoring alternative. The
 * remaining-budget scoring during generation already keeps most days close; this catches the
 * rest — an early slot that undershot with too little of the day left to compensate, or a swap
 * cuisine-variety made — without a full re-optimization. The swap only commits if it actually
 * brings the day's total closer to target; a day left off-target here (no better option exists,
 * or nothing is unlocked) still gets its normal warnOnCalorieDrift console warning.
 */
function repairDayCalorieDrift(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
  household: Household,
  lastUsedDay: Map<string, number>,
): void {
  const dailyCalTarget = dailyCalorieTarget(household);
  if (dailyCalTarget <= 0) return;
  const dailyProtTarget = dailyProteinTarget(household);

  days.forEach((day, dayOfWeek) => {
    if (day.meals.length === 0) return;
    const totals = calculateDailyTotals(day.meals, [...recipesById.values()]);
    const diff = Math.abs(totals.calories - dailyCalTarget) / dailyCalTarget;
    if (diff <= REPAIR_THRESHOLD) return;

    const unlockedMeals = day.meals.filter((m) => !m.locked);
    if (unlockedMeals.length === 0) return;

    const perMealShare = dailyCalTarget / day.meals.length;
    let worst: PlannedMeal | null = null;
    let worstGap = -Infinity;
    for (const meal of unlockedMeals) {
      const recipe = recipesById.get(meal.recipeId);
      if (!recipe) continue;
      const gap = Math.abs(recipe.nutrition.calories - perMealShare);
      if (gap > worstGap) {
        worstGap = gap;
        worst = meal;
      }
    }
    if (!worst) return;
    const oldRecipe = recipesById.get(worst.recipeId);
    if (!oldRecipe) return;

    const usedThisDay = new Set(day.meals.map((m) => m.recipeId));
    const otherMealsTotals = day.meals
      .filter((m) => m.id !== worst!.id)
      .reduce(
        (acc, m) => {
          const r = recipesById.get(m.recipeId);
          if (!r) return acc;
          return { calories: acc.calories + r.nutrition.calories, protein: acc.protein + r.nutrition.protein };
        },
        { calories: 0, protein: 0 },
      );
    const calorieTarget = remainingTargetPerSlot(dailyCalTarget, otherMealsTotals.calories, 1);
    const proteinTarget = remainingTargetPerSlot(dailyProtTarget, otherMealsTotals.protein, 1);

    const candidates = preferSnackSized(
      candidatePool.filter((r) => r.mealType.includes(worst!.mealType) && !usedThisDay.has(r.id)),
      worst.mealType,
    );
    if (candidates.length === 0) return;

    let best: Recipe | null = null;
    let bestScore = -Infinity;
    for (const candidate of candidates) {
      const score = scoreRecipe(candidate, household.all, new Set(), worst.mealType, dayOfWeek, calorieTarget, proteinTarget);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    if (!best) return;

    const newTotal = totals.calories - oldRecipe.nutrition.calories + best.nutrition.calories;
    if (Math.abs(newTotal - dailyCalTarget) >= Math.abs(totals.calories - dailyCalTarget)) return;

    lastUsedDay.set(best.id, dayOfWeek);
    recipesById.set(best.id, best);
    worst.recipeId = best.id;
  });
}

/** A day whose total protein falls below this fraction of the target gets repair attempts (see
 * `repairDayProteinShortfall`). Looser than 1.0 since the generation-time scoring already biases
 * toward hitting the target — this only catches days that ended up meaningfully short. */
const PROTEIN_REPAIR_THRESHOLD = 0.85;
/** Bounded so a pathological day can't loop indefinitely — matches the largest possible meal
 * count (5), since there's never a reason to attempt more swaps than there are meals. */
const MAX_PROTEIN_REPAIR_SWAPS_PER_DAY = 5;

/**
 * Protein's counterpart to `repairDayCalorieDrift`: for any day whose total protein is still
 * below PROTEIN_REPAIR_THRESHOLD of the target after generation, repeatedly swaps out its worst
 * protein-density unlocked meal (least protein per calorie — the meal contributing most bulk for
 * least protein) for a higher-protein alternative, until the day clears the threshold or nothing
 * more can be done. Without this, a day can end up protein-light even though every individual
 * pick looked reasonable in isolation — the scorer's protein reward is real but modest next to
 * calorie alignment (see `scoreRecipe`), so a few well-calorie-matched but protein-poor picks
 * (a broth soup, a fruit smoothie) can slip through generation unnoticed. Runs before
 * `enforceCalorieCeiling` so its hard calorie guarantee always has the final say — a protein swap
 * that pushes a day over the ceiling gets corrected there.
 */
function repairDayProteinShortfall(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
  household: Household,
  lastUsedDay: Map<string, number>,
): void {
  const dailyProtTarget = dailyProteinTarget(household);
  if (dailyProtTarget <= 0) return;
  const dailyCalTarget = dailyCalorieTarget(household);
  const dailyCalCeiling = dailyCalorieCeiling(household);

  days.forEach((day, dayOfWeek) => {
    for (let attempt = 0; attempt < MAX_PROTEIN_REPAIR_SWAPS_PER_DAY; attempt++) {
      if (day.meals.length === 0) return;
      const totals = calculateDailyTotals(day.meals, [...recipesById.values()]);
      if (totals.protein >= dailyProtTarget * PROTEIN_REPAIR_THRESHOLD) return;

      const unlockedMeals = day.meals.filter((m) => !m.locked);
      if (unlockedMeals.length === 0) return;

      // Worst protein density (grams of protein per calorie) — swapping this one out is the
      // biggest single lever for closing the gap without spending extra calorie budget.
      let worst: PlannedMeal | null = null;
      let worstDensity = Infinity;
      for (const meal of unlockedMeals) {
        const recipe = recipesById.get(meal.recipeId);
        if (!recipe) continue;
        const density = recipe.nutrition.calories > 0 ? recipe.nutrition.protein / recipe.nutrition.calories : 0;
        if (density < worstDensity) {
          worstDensity = density;
          worst = meal;
        }
      }
      if (!worst) return;
      const oldRecipe = recipesById.get(worst.recipeId);
      if (!oldRecipe) return;

      const usedThisDay = new Set(day.meals.map((m) => m.recipeId));
      const otherMealsTotals = day.meals
        .filter((m) => m.id !== worst!.id)
        .reduce(
          (acc, m) => {
            const r = recipesById.get(m.recipeId);
            if (!r) return acc;
            return { calories: acc.calories + r.nutrition.calories, protein: acc.protein + r.nutrition.protein };
          },
          { calories: 0, protein: 0 },
        );
      const calorieTarget = remainingTargetPerSlot(dailyCalTarget, otherMealsTotals.calories, 1);
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, otherMealsTotals.protein, 1);
      // Same hard ceiling generation respects: a protein swap shouldn't push the day over budget
      // when a fitting higher-protein option exists.
      const calorieBudget = dailyCalCeiling - otherMealsTotals.calories;

      const candidates = preferSnackSized(
        candidatePool.filter(
          (r) =>
            r.mealType.includes(worst!.mealType) &&
            !usedThisDay.has(r.id) &&
            r.nutrition.protein > oldRecipe.nutrition.protein &&
            r.nutrition.calories <= calorieBudget,
        ),
        worst.mealType,
      );
      if (candidates.length === 0) return; // no higher-protein-and-fitting option exists

      let best: Recipe | null = null;
      let bestScore = -Infinity;
      for (const candidate of candidates) {
        const score = scoreRecipe(candidate, household.all, new Set(), worst.mealType, dayOfWeek, calorieTarget, proteinTarget);
        if (score > bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
      if (!best) return;

      lastUsedDay.set(best.id, dayOfWeek);
      recipesById.set(best.id, best);
      worst.recipeId = best.id;
      // Loop again: this swap alone may not clear the threshold.
    }
  });
}

/** A day whose total protein climbs above this multiple of the target gets repair attempts (see
 * `repairDayProteinExcess`) — matches the scorer's `PROTEIN_IDEAL_UPPER_RATIO`, so this repair
 * pass is fixing exactly the cases the scorer no longer rewards reaching for. */
const PROTEIN_EXCESS_THRESHOLD = 1.4;
/** Bounded so a pathological day can't loop indefinitely — matches the largest possible meal
 * count (5), since there's never a reason to attempt more swaps than there are meals. */
const MAX_PROTEIN_EXCESS_REPAIR_SWAPS_PER_DAY = 5;

/**
 * The other half of protein balance: for any day whose total protein is still above
 * PROTEIN_EXCESS_THRESHOLD of the target after generation, repeatedly swaps out its single
 * highest-protein unlocked meal for a lower-protein alternative, until the day is back under the
 * threshold or nothing more can be done. Without this, a day can swing far past target even
 * though every individual pick looked reasonable — a handful of naturally high-protein recipes
 * (grilled meats, legume-heavy mains) can each look like the best-scoring option for their own
 * slot without anything accounting for how they add up across the day. Pairs with
 * `repairDayProteinShortfall` so protein settles into a consistent day-to-day range instead of
 * swinging between "barely enough" and "well over" depending on which recipes generation happened
 * to reach for.
 */
function repairDayProteinExcess(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
  household: Household,
  lastUsedDay: Map<string, number>,
): void {
  const dailyProtTarget = dailyProteinTarget(household);
  if (dailyProtTarget <= 0) return;
  const dailyCalTarget = dailyCalorieTarget(household);
  const dailyCalCeiling = dailyCalorieCeiling(household);

  days.forEach((day, dayOfWeek) => {
    for (let attempt = 0; attempt < MAX_PROTEIN_EXCESS_REPAIR_SWAPS_PER_DAY; attempt++) {
      if (day.meals.length === 0) return;
      const totals = calculateDailyTotals(day.meals, [...recipesById.values()]);
      if (totals.protein <= dailyProtTarget * PROTEIN_EXCESS_THRESHOLD) return;

      const unlockedMeals = day.meals.filter((m) => !m.locked);
      if (unlockedMeals.length === 0) return;

      // The single biggest contributor is the biggest lever for bringing the day's total down.
      let worst: PlannedMeal | null = null;
      let worstProtein = -Infinity;
      for (const meal of unlockedMeals) {
        const protein = recipesById.get(meal.recipeId)?.nutrition.protein ?? -Infinity;
        if (protein > worstProtein) {
          worstProtein = protein;
          worst = meal;
        }
      }
      if (!worst || worstProtein === -Infinity) return;
      const oldRecipe = recipesById.get(worst.recipeId);
      if (!oldRecipe) return;

      const usedThisDay = new Set(day.meals.map((m) => m.recipeId));
      const otherMealsTotals = day.meals
        .filter((m) => m.id !== worst!.id)
        .reduce(
          (acc, m) => {
            const r = recipesById.get(m.recipeId);
            if (!r) return acc;
            return { calories: acc.calories + r.nutrition.calories, protein: acc.protein + r.nutrition.protein };
          },
          { calories: 0, protein: 0 },
        );
      const calorieTarget = remainingTargetPerSlot(dailyCalTarget, otherMealsTotals.calories, 1);
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, otherMealsTotals.protein, 1);
      const calorieBudget = dailyCalCeiling - otherMealsTotals.calories;

      // Must be both lower-protein than what it's replacing (or the swap accomplishes nothing)
      // and not itself undershoot the slot's own target too badly, so bringing the day down
      // doesn't just trade an excess-protein day for a shortfall one.
      const candidates = preferSnackSized(
        candidatePool.filter(
          (r) =>
            r.mealType.includes(worst!.mealType) &&
            !usedThisDay.has(r.id) &&
            r.nutrition.protein < oldRecipe.nutrition.protein &&
            // Don't trade an excess-protein day for a shortfall one — stay within reach of this
            // slot's own target rather than picking the lowest-protein option available.
            r.nutrition.protein >= proteinTarget * 0.6 &&
            r.nutrition.calories <= calorieBudget,
        ),
        worst.mealType,
      );
      if (candidates.length === 0) return; // no lower-protein-and-fitting option exists

      let best: Recipe | null = null;
      let bestScore = -Infinity;
      for (const candidate of candidates) {
        const score = scoreRecipe(candidate, household.all, new Set(), worst.mealType, dayOfWeek, calorieTarget, proteinTarget);
        if (score > bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
      if (!best) return;

      lastUsedDay.set(best.id, dayOfWeek);
      recipesById.set(best.id, best);
      worst.recipeId = best.id;
      // Loop again: this swap alone may not clear the threshold.
    }
  });
}

/** Bounded so a pathological day can't loop indefinitely — matches the largest possible meal
 * count (5), since there's never a reason to attempt more swaps than there are meals. */
const MAX_CEILING_REPAIR_SWAPS_PER_DAY = 5;

/**
 * Hard final guarantee: for any day still over its calorie ceiling (see
 * `averageDailyCalorieCeiling`) after generation, cuisine-variety enforcement, and the general
 * drift repair above, repeatedly swaps out the largest-calorie unlocked meal for the
 * best-scoring smaller alternative until the day is back under the ceiling — or there's nothing
 * left it can do (every remaining unlocked meal is already the smallest option for its slot, or
 * every meal that day is locked). This is what makes "never exceed the calorie goal" an actual
 * guarantee rather than just a strong bias during generation; `repairDayCalorieDrift` handles
 * ordinary two-directional drift, this handles the one direction that must never happen.
 */
function enforceCalorieCeiling(
  days: DayPlan[],
  candidatePool: Recipe[],
  recipesById: Map<string, Recipe>,
  household: Household,
  lastUsedDay: Map<string, number>,
): void {
  const dailyCalCeiling = dailyCalorieCeiling(household);
  if (dailyCalCeiling <= 0) return;
  const dailyProtTarget = dailyProteinTarget(household);

  days.forEach((day, dayOfWeek) => {
    for (let attempt = 0; attempt < MAX_CEILING_REPAIR_SWAPS_PER_DAY; attempt++) {
      const totals = calculateDailyTotals(day.meals, [...recipesById.values()]);
      if (totals.calories <= dailyCalCeiling) return;

      const unlockedMeals = day.meals.filter((m) => !m.locked);
      if (unlockedMeals.length === 0) return; // every meal is locked — nothing left to swap

      // The biggest single lever for bringing the total down.
      let worst: PlannedMeal | null = null;
      let worstCalories = -Infinity;
      for (const meal of unlockedMeals) {
        const calories = recipesById.get(meal.recipeId)?.nutrition.calories ?? -Infinity;
        if (calories > worstCalories) {
          worstCalories = calories;
          worst = meal;
        }
      }
      if (!worst || worstCalories === -Infinity) return;
      const oldRecipe = recipesById.get(worst.recipeId);
      if (!oldRecipe) return;

      const usedThisDay = new Set(day.meals.map((m) => m.recipeId));
      const otherMealsCalories = totals.calories - oldRecipe.nutrition.calories;
      const otherMealsProtein = day.meals
        .filter((m) => m.id !== worst!.id)
        .reduce((sum, m) => sum + (recipesById.get(m.recipeId)?.nutrition.protein ?? 0), 0);
      const calorieBudget = dailyCalCeiling - otherMealsCalories;
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, otherMealsProtein, 1);

      // Must be both smaller than what it's replacing (or the swap accomplishes nothing) and
      // fit under what's left of the ceiling once this slot is filled.
      const candidates = candidatePool.filter(
        (r) =>
          r.mealType.includes(worst!.mealType) &&
          !usedThisDay.has(r.id) &&
          r.nutrition.calories < oldRecipe.nutrition.calories &&
          r.nutrition.calories <= calorieBudget,
      );
      if (candidates.length === 0) return; // no smaller-and-fitting option exists for this slot

      let best: Recipe | null = null;
      let bestScore = -Infinity;
      for (const candidate of candidates) {
        const score = scoreRecipe(candidate, household.all, new Set(), worst.mealType, dayOfWeek, calorieBudget, proteinTarget);
        if (score > bestScore) {
          bestScore = score;
          best = candidate;
        }
      }
      if (!best) return;

      lastUsedDay.set(best.id, dayOfWeek);
      recipesById.set(best.id, best);
      worst.recipeId = best.id;
      // Loop again: this swap may not be enough on its own to clear the ceiling.
    }
  });
}

/** Warns (does not block) when a day's calorie total drifts too far from the group's target. */
function warnOnCalorieDrift(days: DayPlan[], household: Household, recipes: Recipe[]): void {
  const target = dailyCalorieTarget(household);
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

/** Groups a day's already-locked meals by mealType, in order, so each slot claims its own
 * locked meal (handles multiple slots of the same type, e.g. two snacks, one locked). */
function lockedMealQueueForDay(previousPlan: MealPlan | undefined, date: string): Map<MealType, PlannedMeal[]> {
  const queue = new Map<MealType, PlannedMeal[]>();
  const previousDay = previousPlan?.days.find((d) => d.date === date);
  for (const meal of previousDay?.meals ?? []) {
    if (!meal.locked) continue;
    const existing = queue.get(meal.mealType) ?? [];
    existing.push(meal);
    queue.set(meal.mealType, existing);
  }
  return queue;
}

/**
 * Generates a full 7-day meal plan for the given household, respecting the union of every
 * member's hard constraints, scoring candidates against the owner's targets and every profile's
 * tastes, and avoiding recent history and within-week repeats.
 *
 * `weekStart` pins the first day of the generated window — callers resolve the anchor (e.g.
 * today vs. the account's configured start day) via `resolveWeekStart` before calling in.
 *
 * `customRecipes` (nutrition + mealType already filled in — see customRecipeAdapter) are mixed
 * into the candidate pool like any other recipe, just weighted heavily by the scorer.
 *
 * `previousPlan`, when given, supplies the locked meals to keep: each locked meal is
 * hard-constraint-validated against the current household (see the locked-meal safety block
 * above) and, if still safe, placed into its day/slot directly (skipping generation for that
 * slot) and seeds the same-day/repeat-cooldown bookkeeping, so newly generated meals never
 * duplicate a meal the user locked in. A locked meal that's no longer safe is dropped and its
 * slot regenerated normally.
 */
export function generateWeeklyPlan(
  household: Household,
  allRecipes: Recipe[],
  recentRecipeIds: Set<string>,
  weekStart: Date,
  customRecipes: CustomRecipe[] = [],
  previousPlan?: MealPlan,
): MealPlan {
  const hashimotoMode = resolveHashimotoMode(household.all);
  const reintroducedFoods = resolveReintroducedFoods(household.all);
  const mealSlots = getMealSlots(household.settings.mealsPerDay);
  const allowCalorieDenseBreakfasts = shouldAllowCalorieDenseBreakfasts(household);
  const recipePoolWithCustom = [...allRecipes, ...toEngineRecipes(customRecipes)];

  let candidatePool = filterRecipes(recipePoolWithCustom, household.all, recentRecipeIds, hashimotoMode, reintroducedFoods);
  if (shouldRelaxHistory(candidatePool, mealSlots)) {
    // Relax the history exclusion entirely (equivalent to shrinking the lookback window)
    // rather than re-deriving a 7-day set here, since only the pre-filtered ID set is available.
    candidatePool = filterRecipes(recipePoolWithCustom, household.all, new Set(), hashimotoMode, reintroducedFoods);
  }
  // Emergency-only fallback pools for a slot that comes up completely empty under the profile's
  // real settings (e.g. vegan + strict AIP + a small mealType leaves too few candidates) — see
  // candidatesForSlot. History is already fully relaxed here since these only get used when the
  // primary tier has nothing to offer at all.
  const fallbackTiers = fallbackHashimotoModes(hashimotoMode).map((mode) =>
    filterRecipes(recipePoolWithCustom, household.all, new Set(), mode, reintroducedFoods),
  );
  const slotTiers = [candidatePool, ...fallbackTiers];

  // Built from every tier (not just candidatePool) so a recipe picked via a fallback tier still
  // resolves correctly in the passes below (cuisine variety, calorie repair, drift warning).
  const recipesById = new Map(slotTiers.flat().map((r) => [r.id, r]));
  // Locked-meal nutrition needs to be found even for a recipe the current filters would now
  // exclude (e.g. a profile's diet changed after the meal was locked) — fall back to the full
  // pool rather than only the freshly-filtered candidatePool.
  const fullRecipesById = new Map(recipePoolWithCustom.map((r) => [r.id, r]));
  const dailyCalTarget = dailyCalorieTarget(household);
  const dailyProtTarget = dailyProteinTarget(household);
  const dailyCalCeiling = dailyCalorieCeiling(household);
  const weekDates = getWeekDates(weekStart);
  const lastUsedDay = new Map<string, number>();
  const days: DayPlan[] = [];

  weekDates.forEach((date, dayOfWeek) => {
    const isoDate = format(date, 'yyyy-MM-dd');
    const usedCuisinesLast3Days = cuisinesUsedInLastDays(days, recipesById, 3);
    const lockedQueue = lockedMealQueueForDay(previousPlan, isoDate);
    const usedThisDay = new Set<string>();
    const meals: PlannedMeal[] = [];
    let dayCalories = 0;
    let dayProtein = 0;

    mealSlots.forEach((mealType, slotIndex) => {
      const remainingSlots = mealSlots.length - slotIndex;
      const lockedForSlot = lockedQueue.get(mealType)?.shift();
      if (lockedForSlot) {
        const lockedRecipe = recipesById.get(lockedForSlot.recipeId) ?? fullRecipesById.get(lockedForSlot.recipeId);
        const isSafe = lockedRecipe
          ? passesHardConstraints(lockedRecipe, household.all, hashimotoMode, reintroducedFoods)
          : false;
        if (isSafe) {
          usedThisDay.add(lockedForSlot.recipeId);
          lastUsedDay.set(lockedForSlot.recipeId, dayOfWeek);
          if (lockedRecipe) {
            dayCalories += lockedRecipe.nutrition.calories;
            dayProtein += lockedRecipe.nutrition.protein;
          }
          meals.push({ ...lockedForSlot });
          return;
        }
        // A household change (new member, edited constraint) made this locked meal unsafe.
        // Drop the lock and fall through to normal generation for this slot — see the
        // "locked-meal safety override" rule in profile-redesign.md §5. PlanPage separately
        // pre-scans and toasts this before calling generateWeeklyPlan (see its regenerate
        // handler); this warning is the engine-level, always-on guarantee.
        console.warn(
          `[planGenerator] Dropped locked meal ${lockedForSlot.recipeId} on ${isoDate} (${mealType}) — no longer satisfies the household's hard constraints. Regenerating this slot.`,
        );
      }

      const calorieTarget = remainingTargetPerSlot(dailyCalTarget, dayCalories, remainingSlots);
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, dayProtein, remainingSlots);
      const calorieBudget = dailyCalCeiling - dayCalories;

      const recipe = pickBestCandidate(
        slotTiers,
        mealType,
        usedThisDay,
        lastUsedDay,
        household.all,
        usedCuisinesLast3Days,
        dayOfWeek,
        calorieTarget,
        proteinTarget,
        calorieBudget,
        allowCalorieDenseBreakfasts,
      );
      if (!recipe) return;

      usedThisDay.add(recipe.id);
      lastUsedDay.set(recipe.id, dayOfWeek);
      dayCalories += recipe.nutrition.calories;
      dayProtein += recipe.nutrition.protein;
      meals.push({
        id: nanoid(),
        recipeId: recipe.id,
        mealType,
        servings: household.settings.numberOfPeople,
        locked: false,
      });
    });

    days.push({ date: isoDate, meals });
  });

  enforceCuisineVariety(days, candidatePool, recipesById, household);
  repairDayCalorieDrift(days, candidatePool, recipesById, household, lastUsedDay);
  repairDayProteinShortfall(days, candidatePool, recipesById, household, lastUsedDay);
  repairDayProteinExcess(days, candidatePool, recipesById, household, lastUsedDay);
  enforceCalorieCeiling(days, candidatePool, recipesById, household, lastUsedDay);

  const allRecipesForNutrition = [...recipesById.values()];
  warnOnCalorieDrift(days, household, allRecipesForNutrition);

  return {
    id: nanoid(),
    ownerProfileId: household.owner.id,
    weekStartDate: format(weekDates[0], 'yyyy-MM-dd'),
    days,
    createdAt: new Date().toISOString(),
    householdSignature: householdSignature(household),
  };
}
