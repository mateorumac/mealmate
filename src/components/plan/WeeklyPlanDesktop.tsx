import { motion } from 'framer-motion';
import { Flame, Lock, RefreshCw, Unlock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RecipeThumb } from '../recipe/RecipeThumb';
import { useLocalized } from '../../hooks/useLocalized';
import { useTranslation } from '../../hooks/useTranslation';
import { formatDayShort } from '../../utils/dates';
import type { MealPlan, PlannedMeal } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

interface WeeklyPlanDesktopProps {
  plan: MealPlan;
  recipesById: Map<string, Recipe>;
  onSwap: (meal: PlannedMeal, dayDate: string) => void;
  onToggleLock: (meal: PlannedMeal) => void;
}

export function WeeklyPlanDesktop({ plan, recipesById, onSwap, onToggleLock }: WeeklyPlanDesktopProps) {
  const { locale } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="grid grid-cols-7 gap-3 p-6">
      {plan.days.map((day) => {
        const dateObj = new Date(day.date);
        return (
          <div key={day.date} className="flex flex-col gap-2">
            <div className="mb-1 text-center">
              <p className="text-[11px] font-semibold uppercase text-text-tertiary">
                {formatDayShort(dateObj, locale)}
              </p>
              <p className="text-sm font-bold text-text-primary">{dateObj.getDate()}</p>
            </div>

            {day.meals.map((meal, index) => {
              const recipe = recipesById.get(meal.recipeId);
              if (!recipe) return null;

              return (
                // Keyed by recipeId, not meal.id — see PlanPage's mobile list for why: only a
                // slot whose recipe actually changed (regenerated or swapped) remounts and plays
                // the entrance; a locked or untouched meal stays put with no motion.
                <motion.div
                  key={meal.recipeId}
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32, delay: Math.min(index * 0.035, 0.21), ease: [0.16, 1, 0.3, 1] }}
                  className="group relative rounded-xl bg-surface p-2 shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/recipe/${recipe.id}`, { state: { backgroundLocation: location } })}
                    className="flex w-full flex-col items-center gap-1 text-center"
                  >
                    <RecipeThumb recipe={recipe} emojiSize="text-xl" className="h-9 w-9 rounded-lg" />
                    <span className="line-clamp-2 text-xs font-medium text-text-primary">
                      {loc(recipe.name)}
                    </span>
                    <span className="flex items-center gap-0.5 text-[11px] text-text-secondary">
                      <Flame size={11} className="shrink-0 text-orange-600" />
                      {Math.round(recipe.nutrition.calories)}
                    </span>
                  </button>

                  <div className="absolute right-1 top-1 flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => onSwap(meal, day.date)}
                      className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-secondary text-text-secondary hover:text-text-primary"
                    >
                      <RefreshCw size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleLock(meal)}
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        meal.locked
                          ? 'bg-brand-primary text-white'
                          : 'bg-surface-secondary text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {meal.locked ? <Lock size={12} /> : <Unlock size={12} />}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
