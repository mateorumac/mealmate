import { Minus, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet } from '../ui/BottomSheet';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Input } from '../ui/Input';
import { NumberStepper } from '../ui/NumberStepper';
import { useTranslation } from '../../hooks/useTranslation';
import {
  CUSTOM_RECIPE_ICONS,
  CustomRecipeIcon,
  DEFAULT_CUSTOM_RECIPE_ICON,
} from '../../utils/customRecipeIcons';
import type { MealType } from '../../types/common';
import type { CustomIngredient, CustomRecipe } from '../../types/customRecipe';

interface AddRecipeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (recipe: Omit<CustomRecipe, 'id' | 'profileId' | 'createdAt'>) => void;
}

const EMPTY_INGREDIENT: CustomIngredient = { name: '', amount: 1, unit: '' };
const MEAL_TYPES: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];

/** Bottom-sheet form for a user to type in their own recipe. Deliberately minimal — no
 * cuisine/allergen fields, since a custom recipe never enters the Discover swipe deck. Nutrition
 * and meal-type ARE offered, but stay optional: only once both are filled in does the recipe
 * become eligible for weekly meal plan generation (see CustomRecipe, customRecipeAdapter). */
export function AddRecipeSheet({ isOpen, onClose, onSave }: AddRecipeSheetProps) {
  const { t } = useTranslation();

  const [icon, setIcon] = useState<string>(DEFAULT_CUSTOM_RECIPE_ICON);
  const [name, setName] = useState('');
  const [prepTime, setPrepTime] = useState(10);
  const [cookTime, setCookTime] = useState(20);
  const [servings, setServings] = useState(2);
  const [ingredients, setIngredients] = useState<CustomIngredient[]>([{ ...EMPTY_INGREDIENT }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [mealTypes, setMealTypes] = useState<MealType[]>([]);
  const [calories, setCalories] = useState(0);
  const [protein, setProtein] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const toggleMealType = (mealType: MealType) => {
    setMealTypes((prev) =>
      prev.includes(mealType) ? prev.filter((m) => m !== mealType) : [...prev, mealType],
    );
  };

  const reset = () => {
    setIcon(DEFAULT_CUSTOM_RECIPE_ICON);
    setName('');
    setPrepTime(10);
    setCookTime(20);
    setServings(2);
    setIngredients([{ ...EMPTY_INGREDIENT }]);
    setSteps(['']);
    setMealTypes([]);
    setCalories(0);
    setProtein(0);
    setCarbs(0);
    setFat(0);
    setError(null);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const updateIngredient = (index: number, updates: Partial<CustomIngredient>) => {
    setIngredients((prev) => prev.map((ing, i) => (i === index ? { ...ing, ...updates } : ing)));
  };

  const removeIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, i) => i !== index));
  };

  const updateStep = (index: number, value: string) => {
    setSteps((prev) => prev.map((step, i) => (i === index ? value : step)));
  };

  const removeStep = (index: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    const trimmedName = name.trim();
    const cleanedSteps = steps.map((step) => step.trim()).filter(Boolean);
    if (!trimmedName) {
      setError(t.recipe.nameRequired);
      return;
    }
    if (cleanedSteps.length === 0) {
      setError(t.recipe.stepRequired);
      return;
    }

    const cleanedIngredients = ingredients
      .map((ing) => ({ ...ing, name: ing.name.trim(), unit: ing.unit.trim() }))
      .filter((ing) => ing.name.length > 0);

    // Plan-eligible only once there's at least one meal type and some calories entered — a
    // recipe with mealType but no macros filled in stays reference-only rather than silently
    // scoring as a 0-calorie meal.
    const isPlanEligible = mealTypes.length > 0 && calories > 0;

    onSave({
      icon,
      name: trimmedName,
      mealType: mealTypes.length > 0 ? mealTypes : undefined,
      nutrition: isPlanEligible
        ? { calories, protein, carbs, fat, fiber: 0, sugar: 0, sodium: 0 }
        : undefined,
      prepTime,
      cookTime,
      servings,
      ingredients: cleanedIngredients,
      steps: cleanedSteps,
    });
    reset();
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={handleClose} title={t.swipe.addRecipe}>
      <div className="flex flex-col gap-6">
        {/* Icon + name: the same "big preview circle above a picker grid" pattern the
            onboarding avatar step uses, so a custom recipe's identity is set the same way a
            profile's is — just drawn icons instead of emoji (see CustomRecipeIcon). */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand-primary-light text-brand-primary shadow-sm">
            <CustomRecipeIcon icon={icon} size={34} strokeWidth={1.75} />
          </div>
          <div className="w-full">
            <Input
              placeholder={t.recipe.recipeNamePlaceholder}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              className="text-center"
            />
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm font-medium text-text-secondary">{t.recipe.iconLabel}</p>
          <div className="grid grid-cols-6 gap-2">
            {CUSTOM_RECIPE_ICONS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                aria-pressed={icon === key}
                aria-label={t.recipe.iconNames[key]}
                className={`flex aspect-square items-center justify-center rounded-full border-2 transition-colors ${
                  icon === key
                    ? 'border-brand-primary bg-brand-primary-light text-brand-primary'
                    : 'border-transparent bg-surface-secondary text-text-secondary hover:bg-border'
                }`}
              >
                <CustomRecipeIcon icon={key} size={20} strokeWidth={1.75} />
              </button>
            ))}
          </div>
        </div>

        <Card className="flex flex-col divide-y divide-border !p-0">
          <div className="flex items-center justify-between gap-4 p-4">
            <span className="text-sm font-medium text-text-primary">{t.plan.prepTime}</span>
            <NumberStepper value={prepTime} onChange={setPrepTime} min={0} max={240} step={5} />
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <span className="text-sm font-medium text-text-primary">{t.plan.cookTime}</span>
            <NumberStepper value={cookTime} onChange={setCookTime} min={0} max={240} step={5} />
          </div>
          <div className="flex items-center justify-between gap-4 p-4">
            <span className="text-sm font-medium text-text-primary">{t.recipe.servings}</span>
            <NumberStepper value={servings} onChange={setServings} min={1} max={20} />
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-bold text-text-primary">{t.recipe.mealPlanSection}</h3>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-text-secondary">{t.recipe.mealTypeLabel}</p>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPES.map((mealType) => (
                <Chip
                  key={mealType}
                  label={t.meals[mealType]}
                  selected={mealTypes.includes(mealType)}
                  onClick={() => toggleMealType(mealType)}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-text-secondary">{t.recipe.nutritionLabel}</p>
            <p className="text-xs text-text-tertiary">{t.recipe.nutritionHint}</p>
          </div>
          <Card className="flex flex-col divide-y divide-border !p-0">
            <div className="flex items-center justify-between gap-4 p-4">
              <span className="text-sm font-medium text-text-primary">{t.plan.calories}</span>
              <NumberStepper value={calories} onChange={setCalories} min={0} max={2000} step={10} />
            </div>
            <div className="flex items-center justify-between gap-4 p-4">
              <span className="text-sm font-medium text-text-primary">{t.plan.protein}</span>
              <NumberStepper value={protein} onChange={setProtein} min={0} max={200} />
            </div>
            <div className="flex items-center justify-between gap-4 p-4">
              <span className="text-sm font-medium text-text-primary">{t.plan.carbs}</span>
              <NumberStepper value={carbs} onChange={setCarbs} min={0} max={300} />
            </div>
            <div className="flex items-center justify-between gap-4 p-4">
              <span className="text-sm font-medium text-text-primary">{t.plan.fat}</span>
              <NumberStepper value={fat} onChange={setFat} min={0} max={200} />
            </div>
          </Card>

          {mealTypes.length > 0 && (
            <p className="text-xs text-text-tertiary">{t.recipe.nutritionSafetyNote}</p>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-sm font-bold text-text-primary">{t.recipe.ingredients}</h3>
          <div className="flex flex-col gap-2">
            {ingredients.map((ingredient, index) => (
              <div key={index} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    placeholder={t.recipe.ingredientName}
                    value={ingredient.name}
                    onChange={(e) => updateIngredient(index, { name: e.target.value })}
                  />
                </div>
                <div className="w-16 shrink-0">
                  <Input
                    type="number"
                    placeholder={t.recipe.ingredientAmount}
                    value={ingredient.amount}
                    onChange={(e) => updateIngredient(index, { amount: Number(e.target.value) || 0 })}
                  />
                </div>
                <div className="w-20 shrink-0">
                  <Input
                    placeholder={t.recipe.ingredientUnit}
                    value={ingredient.unit}
                    onChange={(e) => updateIngredient(index, { unit: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => removeIngredient(index)}
                  aria-label={t.recipe.removeIngredient}
                  disabled={ingredients.length === 1}
                  className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl text-text-tertiary transition-colors hover:bg-surface-secondary hover:text-danger disabled:pointer-events-none disabled:opacity-30"
                >
                  <Minus size={18} />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIngredients((prev) => [...prev, { ...EMPTY_INGREDIENT }])}
            className="mt-1 self-start bg-surface! shadow-sm"
          >
            <Plus size={16} />
            {t.recipe.addIngredient}
          </Button>
        </div>

        <div className="flex flex-col gap-2.5">
          <h3 className="text-sm font-bold text-text-primary">{t.recipe.steps}</h3>
          <div className="flex flex-col gap-2">
            {steps.map((step, index) => (
              <div key={index} className="flex items-start gap-2">
                <span className="mt-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-xs font-bold text-brand-primary">
                  {index + 1}
                </span>
                <textarea
                  value={step}
                  placeholder={t.recipe.stepPlaceholder}
                  onChange={(e) => updateStep(index, e.target.value)}
                  rows={2}
                  className="min-h-[3rem] flex-1 resize-none rounded-xl border-2 border-border bg-surface px-4 py-2.5 text-sm text-text-primary placeholder:text-text-tertiary transition-colors focus:border-brand-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeStep(index)}
                  aria-label={t.recipe.removeStep}
                  disabled={steps.length === 1}
                  className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-tertiary transition-colors hover:bg-surface-secondary hover:text-danger disabled:pointer-events-none disabled:opacity-30"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setSteps((prev) => [...prev, ''])}
            className="mt-1 self-start bg-surface! shadow-sm"
          >
            <Plus size={16} />
            {t.recipe.addStep}
          </Button>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <Button onClick={handleSave} fullWidth>
          {t.recipe.saveRecipe}
        </Button>
      </div>
    </BottomSheet>
  );
}
