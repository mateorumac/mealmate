import { Clock, Flame, Lock, RefreshCw, Unlock } from 'lucide-react';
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
}

export function MealCard({ meal, recipe, onSwap, onToggleLock }: MealCardProps) {
  const loc = useLocalized();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  if (!recipe) return null;

  const totalTime = recipe.prepTime + recipe.cookTime;

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm">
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
          <p className="mt-0.5 flex items-center gap-1 text-xs text-text-secondary">
            <Clock size={12} className="shrink-0 text-sky-500" />
            <span>
              {totalTime} {t.plan.minutes}
            </span>
            <span className="text-text-tertiary">·</span>
            <Flame size={12} className="shrink-0 text-orange-600" />
            <span>
              {Math.round(recipe.nutrition.calories)} {t.plan.calories}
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
  );
}
