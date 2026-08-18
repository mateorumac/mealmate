import { Clock, Flame } from 'lucide-react';
import { useMemo } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { allRecipes, recipesById } from '../../data/allRecipes';
import { filterRecipes } from '../../engine/recipeFilter';
import { scoreRecipe } from '../../engine/recipeScorer';
import { useLocalized } from '../../hooks/useLocalized';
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
  const profiles = useAccountStore((state) => state.getAllActiveProfiles());
  const swapMeal = usePlanStore((state) => state.swapMeal);
  // Subscribe to the raw entries array (stable reference) rather than calling
  // getRecentRecipeIds() as a selector — that allocates a new Set every render,
  // which useSyncExternalStore treats as a changed snapshot and loops forever.
  const historyEntries = useHistoryStore((state) => state.entries);
  const recentRecipeIds = useMemo(
    () => useHistoryStore.getState().getRecentRecipeIds(14),
    [historyEntries],
  );

  const alternatives = useMemo<Recipe[]>(() => {
    if (!plan || !meal || !dayDate || !account || profiles.length === 0) return [];

    const hashimotoMode = profiles.some(
      (p) => p.healthConditions.includes('hashimoto') && p.hashimotoMode === 'strict',
    )
      ? 'strict'
      : profiles.some((p) => p.healthConditions.includes('hashimoto') && p.hashimotoMode === 'moderate')
        ? 'moderate'
        : undefined;
    const reintroducedFoods = [...new Set(profiles.flatMap((p) => p.reintroducedFoods ?? []))];

    const pool = filterRecipes(allRecipes, profiles, recentRecipeIds, hashimotoMode, reintroducedFoods).filter(
      (recipe) => recipe.mealType.includes(meal.mealType) && recipe.id !== meal.recipeId,
    );

    const dayIndex = plan.days.findIndex((day) => day.date === dayDate);
    const usedCuisinesLast3Days = new Set<Cuisine>(
      plan.days
        .slice(Math.max(0, dayIndex - 2), dayIndex + 1)
        .flatMap((day) => day.meals.map((m) => recipesById.get(m.recipeId)?.cuisine))
        .filter((cuisine): cuisine is Cuisine => Boolean(cuisine)),
    );

    return pool
      .map((recipe) => ({
        recipe,
        score: scoreRecipe(
          recipe,
          profiles,
          usedCuisinesLast3Days,
          meal.mealType,
          dayIndex,
          account.settings.mealsPerDay,
        ),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, ALTERNATIVE_COUNT)
      .map((entry) => entry.recipe);
  }, [plan, meal, dayDate, account, profiles, recentRecipeIds]);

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
                <p className="flex items-center gap-1 text-xs text-text-secondary">
                  <Clock size={12} className="shrink-0 text-sky-500" />
                  <span>
                    {recipe.prepTime + recipe.cookTime} {t.plan.minutes}
                  </span>
                  <span className="text-text-tertiary">·</span>
                  <Flame size={12} className="shrink-0 text-orange-600" />
                  <span>
                    {Math.round(recipe.nutrition.calories)} {t.plan.calories}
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
