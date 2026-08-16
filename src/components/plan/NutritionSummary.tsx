import { calculateDailyTotals } from '../../engine/nutritionCalculator';
import { useTranslation } from '../../hooks/useTranslation';
import type { PlannedMeal } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

interface NutritionSummaryProps {
  meals: PlannedMeal[];
  recipes: Recipe[];
}

export function NutritionSummary({ meals, recipes }: NutritionSummaryProps) {
  const { t } = useTranslation();
  const totals = calculateDailyTotals(meals, recipes);

  const proteinCals = totals.protein * 4;
  const carbsCals = totals.carbs * 4;
  const fatCals = totals.fat * 9;
  const macroTotal = proteinCals + carbsCals + fatCals || 1;

  const segments = [
    { key: 'protein', label: t.plan.protein, grams: totals.protein, cals: proteinCals, color: 'bg-sky-500' },
    { key: 'carbs', label: t.plan.carbs, grams: totals.carbs, cals: carbsCals, color: 'bg-amber-500' },
    { key: 'fat', label: t.plan.fat, grams: totals.fat, cals: fatCals, color: 'bg-pink-500' },
  ] as const;

  return (
    <div className="rounded-2xl bg-surface p-4 shadow-sm">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-text-secondary">{t.plan.dailyTotal}</span>
        <span className="text-2xl font-bold text-text-primary">
          {Math.round(totals.calories)}
          <span className="ml-1 text-sm font-normal text-text-secondary">{t.plan.calories}</span>
        </span>
      </div>

      <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-surface-secondary">
        {segments.map((segment) => (
          <div
            key={segment.key}
            className={segment.color}
            style={{ width: `${(segment.cals / macroTotal) * 100}%` }}
          />
        ))}
      </div>

      <div className="mt-2.5 flex justify-between text-xs text-text-secondary">
        {segments.map((segment) => (
          <span key={segment.key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${segment.color}`} />
            {segment.label} {Math.round(segment.grams)}g
          </span>
        ))}
      </div>
    </div>
  );
}
