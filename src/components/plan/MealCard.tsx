import { AlertTriangle, BicepsFlexed, Clock, Flame, Lock, RefreshCw, Unlock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RecipeThumb } from '../recipe/RecipeThumb';
import { useLocalized } from '../../hooks/useLocalized';
import { useTranslation } from '../../hooks/useTranslation';
import type { PlannedMeal } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

interface MealCardProps {
  meal: PlannedMeal;
  recipe: Recipe | undefined;
  onSwap: () => void;
  onToggleLock: () => void;
  /** Set when this meal now fails a household hard constraint (see PlanPage's per-render
   * conflict scan) — surfaced as a red badge naming the reason and the member. */
  conflict?: { reason: string; profileName: string };
}

export function MealCard({ meal, recipe, onSwap, onToggleLock, conflict }: MealCardProps) {
  const loc = useLocalized();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  if (!recipe) return null;

  const totalTime = recipe.prepTime + recipe.cookTime;

  return (
    // Same layered-shadow + hairline-ring depth language as the rest of the plan screen
    // (NutritionSummary's card, the sticky header) instead of the flat default shadow-sm.
    <div className="flex flex-col gap-2 rounded-2xl bg-surface p-3 shadow-[0_10px_20px_-14px_rgba(15,23,42,0.35)] ring-1 ring-border/60">
      {conflict && (
        <div className="flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-semibold text-danger">
          <AlertTriangle size={12} strokeWidth={2.5} className="shrink-0" />
          <span className="truncate">{conflict.reason} — {conflict.profileName}</span>
        </div>
      )}
      <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => navigate(`/recipe/${recipe.id}`, { state: { backgroundLocation: location } })}
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <RecipeThumb recipe={recipe} className="h-14 w-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-brand-primary">
            {t.meals[meal.mealType]}
          </span>
          <p className="truncate text-sm font-semibold text-text-primary">{loc(recipe.name)}</p>
          {/* Each value carries more visual weight than its unit — same value/label split as
              NutritionSummary's macro row — so the numbers themselves read at a glance. */}
          <p className="mt-1 flex items-center gap-1.5 whitespace-nowrap text-[13px] text-text-secondary">
            <Clock size={14} strokeWidth={2.25} className="shrink-0 text-sky-500" />
            <span>
              <span className="font-semibold text-text-primary">{totalTime}</span> {t.plan.minutes}
            </span>
            <span className="text-text-tertiary">·</span>
            <Flame size={14} strokeWidth={2.25} className="shrink-0 text-orange-600" />
            {/* "kcal" (not t.plan.calories, which spells the full word "Calories"/"Kalorije")
                to keep this row short — the abbreviation itself is identical in every locale
                this app supports. */}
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

      <div className="flex shrink-0 flex-col gap-1.5">
        <button
          type="button"
          onClick={onSwap}
          aria-label={t.plan.swap}
          className="flex h-8 w-8 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-surface-secondary"
        >
          <RefreshCw size={16} />
        </button>
        <button
          type="button"
          onClick={onToggleLock}
          aria-label={meal.locked ? t.plan.unlock : t.plan.lock}
          className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
            meal.locked
              ? 'bg-brand-primary text-white'
              : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          {meal.locked ? <Lock size={16} /> : <Unlock size={16} />}
        </button>
      </div>
      </div>
    </div>
  );
}
