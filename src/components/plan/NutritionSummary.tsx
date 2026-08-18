import { calculateDailyTotals } from '../../engine/nutritionCalculator';
import { useTranslation } from '../../hooks/useTranslation';
import type { PlannedMeal } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

interface NutritionSummaryProps {
  meals: PlannedMeal[];
  recipes: Recipe[];
  /** The active profile's daily calorie target. Omitted when the profile has none set. */
  goalCalories?: number;
}

export function NutritionSummary({ meals, recipes, goalCalories }: NutritionSummaryProps) {
  const { t } = useTranslation();
  const totals = calculateDailyTotals(meals, recipes);
  const calories = Math.round(totals.calories);

  const proteinCals = totals.protein * 4;
  const carbsCals = totals.carbs * 4;
  const fatCals = totals.fat * 9;
  const macroTotal = proteinCals + carbsCals + fatCals || 1;

  const segments = [
    { key: 'protein', label: t.plan.protein, grams: totals.protein, cals: proteinCals, color: 'bg-sky-500' },
    { key: 'carbs', label: t.plan.carbs, grams: totals.carbs, cals: carbsCals, color: 'bg-amber-500' },
    { key: 'fat', label: t.plan.fat, grams: totals.fat, cals: fatCals, color: 'bg-pink-500' },
  ] as const;

  const goalProgress = goalCalories ? Math.min(100, (calories / goalCalories) * 100) : null;
  const remaining = goalCalories ? goalCalories - calories : null;
  const isOverGoal = remaining !== null && remaining < 0;

  return (
    <div className="rounded-[28px] bg-surface p-5 shadow-[0_20px_36px_-28px_rgba(15,23,42,0.4)] ring-1 ring-border/60">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[13px] font-medium text-text-secondary">{t.plan.dailyTotal}</span>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="text-[36px] font-bold leading-none tracking-tight text-text-primary tabular-nums">
              {calories.toLocaleString()}
            </span>
            <span className="text-sm font-medium text-text-tertiary">{t.plan.calories}</span>
          </div>
          {goalCalories !== undefined && (
            <span className="mt-1 block text-[13px] text-text-tertiary tabular-nums">
              {t.plan.of} {goalCalories.toLocaleString()} {t.plan.kcalGoal}
            </span>
          )}
        </div>

        {remaining !== null && (
          <div
            className={`flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl px-4 py-2.5 shadow-[0_10px_20px_-10px_rgba(2,90,57,0.6)] ${isOverGoal ? 'bg-danger' : 'bg-brand-forest'}`}
          >
            <span className="text-xl font-bold leading-none tabular-nums text-white">
              {Math.abs(Math.round(remaining)).toLocaleString()}
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-white/80">
              {isOverGoal ? t.plan.overGoal : t.plan.remaining}
            </span>
          </div>
        )}
      </div>

      {goalProgress !== null && (
        <div
          className={`mt-4 h-2 w-full overflow-hidden rounded-full bg-surface-secondary ring-1 ${isOverGoal ? 'ring-danger/30' : 'ring-brand-primary/35'}`}
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 ease-out ${isOverGoal ? 'bg-danger' : 'bg-brand-primary'}`}
            style={{ width: `${isOverGoal ? 100 : goalProgress}%` }}
          />
        </div>
      )}

      <div className="mt-4 h-px bg-border/60" />

      <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-surface-secondary">
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={`${segment.color} first:rounded-l-full last:rounded-r-full`}
            style={{ width: `${(segment.cals / macroTotal) * 100}%` }}
          />
        ))}
      </div>

      <div className="mt-3 flex justify-between text-xs text-text-secondary">
        {segments.map((segment) => (
          <span key={segment.key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${segment.color}`} />
            {segment.label} <span className="font-medium text-text-primary">{Math.round(segment.grams)}g</span>
          </span>
        ))}
      </div>
    </div>
  );
}
