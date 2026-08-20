import { BicepsFlexed, Clock, Flame } from 'lucide-react';
import { useMemo } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { dailyCalorieCeiling, dailyCalorieTarget, dailyProteinTarget, remainingTargetPerSlot } from '../../engine/nutritionCalculator';
import { filterRecipes } from '../../engine/recipeFilter';
import { resolveHousehold } from '../../engine/household';
import { resolveHashimotoMode, resolveReintroducedFoods } from '../../engine/planGenerator';
import { scoreRecipe } from '../../engine/recipeScorer';
import { preferSnackSized } from '../../engine/slotSizing';
import { useLocalized } from '../../hooks/useLocalized';
import { useMergedRecipes } from '../../hooks/useMergedRecipes';
import { useTranslation } from '../../hooks/useTranslation';
import { useAccountStore } from '../../stores/useAccountStore';
import { useHistoryStore } from '../../stores/useHistoryStore';
import { usePlanStore } from '../../stores/usePlanStore';
import { cuisineGradient } from '../../utils/cuisineTheme';
import type { Cuisine } from '../../types/common';
import type { PlannedMeal, MealPlan } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

interface SwapSheetProps {
  isOpen: boolean;
  onClose: () => void;
  plan: MealPlan | null;
  meal: PlannedMeal | null;
  dayDate: string | null;
}

const ALTERNATIVE_COUNT = 3;

export function SwapSheet({ isOpen, onClose, plan, meal, dayDate }: SwapSheetProps) {
  const { t } = useTranslation();
  const loc = useLocalized();
  const account = useAccountStore((state) => state.getActiveAccount());
  const household = useMemo(() => {
    if (!account) return null;
    try {
      return resolveHousehold(account);
    } catch {
      return null; // a broken owner is surfaced as "no household" rather than crashing the sheet
    }
  }, [account]);
  const swapMeal = usePlanStore((state) => state.swapMeal);
  const { recipes: allRecipes, recipesById } = useMergedRecipes();
  // Subscribe to the raw entries array (stable reference) rather than calling
  // getRecentRecipeIds() as a selector — that allocates a new Set every render,
  // which useSyncExternalStore treats as a changed snapshot and loops forever.
  const historyEntries = useHistoryStore((state) => state.entries);
  const recentRecipeIds = useMemo(
    () => useHistoryStore.getState().getRecentRecipeIds(14),
    [historyEntries],
  );

  const alternatives = useMemo<Recipe[]>(() => {
    if (!plan || !meal || !dayDate || !household) return [];

    const profiles = household.all;
    // Same resolveHashimotoMode/resolveReintroducedFoods generateWeeklyPlan itself uses — this
    // used to be a hand-rolled copy that additionally required healthConditions to include
    // 'hashimoto', which could disagree with the engine's actual (hashimotoMode-only) behavior.
    const hashimotoMode = resolveHashimotoMode(profiles);
    const reintroducedFoods = resolveReintroducedFoods(profiles);

    const pool = preferSnackSized(
      filterRecipes(allRecipes, profiles, recentRecipeIds, hashimotoMode, reintroducedFoods).filter(
        (recipe) => recipe.mealType.includes(meal.mealType) && recipe.id !== meal.recipeId,
      ),
      meal.mealType,
    );

    const dayIndex = plan.days.findIndex((day) => day.date === dayDate);
    const usedCuisinesLast3Days = new Set<Cuisine>(
      plan.days
        .slice(Math.max(0, dayIndex - 2), dayIndex + 1)
        .flatMap((day) => day.meals.map((m) => recipesById.get(m.recipeId)?.cuisine))
        .filter((cuisine): cuisine is Cuisine => Boolean(cuisine)),
    );

    // Same "remaining budget" logic generation uses: swapping affects only this one slot, so
    // its target is the day's full target minus what the day's other meals already account for
    // — not a flat daily-total/meal-count average, which would ignore how those other meals
    // actually turned out.
    const otherMealsTotals = (plan.days[dayIndex]?.meals ?? [])
      .filter((m) => m.id !== meal.id)
      .reduce(
        (totals, m) => {
          const recipe = recipesById.get(m.recipeId);
          if (!recipe) return totals;
          return {
            calories: totals.calories + recipe.nutrition.calories,
            protein: totals.protein + recipe.nutrition.protein,
          };
        },
        { calories: 0, protein: 0 },
      );
    const calorieTarget = remainingTargetPerSlot(dailyCalorieTarget(household), otherMealsTotals.calories, 1);
    const proteinTarget = remainingTargetPerSlot(dailyProteinTarget(household), otherMealsTotals.protein, 1);

    // Never suggest a swap that would push the day over its calorie ceiling when an option
    // exists that wouldn't — same hard rule generation follows (see dailyCalorieCeiling).
    // Only fall back to over-ceiling options if literally nothing in the pool fits, so the
    // sheet doesn't end up with nothing to offer.
    const calorieBudget = dailyCalorieCeiling(household) - otherMealsTotals.calories;
    const withinBudget = pool.filter((recipe) => recipe.nutrition.calories <= calorieBudget);
    const scoringPool = withinBudget.length > 0 ? withinBudget : pool;

    return scoringPool
      .map((recipe) => ({
        recipe,
        score: scoreRecipe(recipe, profiles, usedCuisinesLast3Days, meal.mealType, dayIndex, calorieTarget, proteinTarget),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, ALTERNATIVE_COUNT)
      .map((entry) => entry.recipe);
  }, [plan, meal, dayDate, household, recentRecipeIds, allRecipes, recipesById]);

  const handleSelect = (recipe: Recipe) => {
    if (!plan || !meal || !dayDate) return;
    swapMeal(plan.id, dayDate, meal.id, recipe.id);
    onClose();
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={t.plan.swapTitle}>
      {alternatives.length === 0 ? (
        <p className="py-6 text-center text-sm text-text-secondary">{t.plan.noSwapOptions}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {alternatives.map((recipe) => (
            <button
              key={recipe.id}
              type="button"
              onClick={() => handleSelect(recipe)}
              className="flex items-center gap-3 rounded-xl border border-border p-3 text-left transition-colors hover:border-brand-primary"
            >
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg text-2xl"
                style={{ background: cuisineGradient(recipe.cuisine) }}
              >
                {recipe.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text-primary">{loc(recipe.name)}</p>
                {/* Same value/label split, icon sizing, and "kcal" abbreviation as MealCard's meta
                    row, so a swap option reads identically to the card it would replace. */}
                <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[13px] text-text-secondary">
                  <Clock size={14} strokeWidth={2.25} className="shrink-0 text-sky-500" />
                  <span>
                    <span className="font-semibold text-text-primary">{recipe.prepTime + recipe.cookTime}</span>{' '}
                    {t.plan.minutes}
                  </span>
                  <span className="text-text-tertiary">·</span>
                  <Flame size={14} strokeWidth={2.25} className="shrink-0 text-orange-600" />
                  <span>
                    <span className="font-semibold text-text-primary">{Math.round(recipe.nutrition.calories)}</span> kcal
                  </span>
                  <span className="text-text-tertiary">·</span>
                  <BicepsFlexed size={14} strokeWidth={2.25} className="shrink-0 text-rose-500" />
                  <span>
                    <span className="font-semibold text-text-primary">{Math.round(recipe.nutrition.protein)}</span> g
                  </span>
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </BottomSheet>
  );
}
