import { useState } from 'react';
import { useLocalized } from '../../hooks/useLocalized';
import { useLanguageStore } from '../../stores/useLanguageStore';
import { translateUnit } from '../../utils/units';
import type { Ingredient } from '../../types/recipe';

interface IngredientListProps {
  ingredients: Ingredient[];
  /** Servings-adjustment multiplier applied to each ingredient's amount. */
  scale: number;
}

/** Renders scaled ingredient amounts with checkboxes for cooking-mode tracking. */
export function IngredientList({ ingredients, scale }: IngredientListProps) {
  const loc = useLocalized();
  const locale = useLanguageStore((state) => state.locale);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const toggle = (index: number) => setChecked((prev) => ({ ...prev, [index]: !prev[index] }));

  return (
    <ul className="flex flex-col divide-y divide-border">
      {ingredients.map((ingredient, index) => {
        const scaledAmount = ingredient.amount * scale;
        const displayAmount = Number.isInteger(scaledAmount)
          ? scaledAmount
          : Math.round(scaledAmount * 10) / 10;
        const isChecked = Boolean(checked[index]);

        return (
          <li key={index}>
            <label className="flex cursor-pointer items-center gap-3 py-2.5">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggle(index)}
                className="h-5 w-5 shrink-0 rounded border-border accent-[var(--brand-primary)]"
              />
              <span
                className={`flex-1 text-sm ${
                  isChecked ? 'text-text-tertiary line-through' : 'text-text-primary'
                }`}
              >
                {loc(ingredient.name)}
              </span>
              <span className="shrink-0 text-sm font-medium text-text-secondary">
                {displayAmount} {translateUnit(ingredient.unit, scaledAmount, locale)}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
