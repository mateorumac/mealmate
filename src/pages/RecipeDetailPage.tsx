import { Clock, Heart, Trash2, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { IngredientList } from '../components/recipe/IngredientList';
import { RecipeThumb } from '../components/recipe/RecipeThumb';
import { StepList } from '../components/recipe/StepList';
import { NumberStepper } from '../components/ui/NumberStepper';
import { recipesById } from '../data/allRecipes';
import { useLocalized } from '../hooks/useLocalized';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { useCustomRecipeStore } from '../stores/useCustomRecipeStore';
import { CustomRecipeIcon } from '../utils/customRecipeIcons';
import { cuisineLabel } from '../utils/cuisineTheme';

interface NutritionRingProps {
  label: string;
  value: number;
  unit: string;
  color: string;
  /** The ring's unfilled track — each macro's own color at ~15% strength (the same
   * fill/light pairing brand-primary/brand-primary-light already establishes), so the track
   * reads as "this ring's color, dimmed" instead of one flat neutral gray borrowed for all four. */
  trackColor: string;
  /** Reference max used only to size the ring's fill — not a hard nutrition target. */
  referenceMax: number;
}

function NutritionRing({ label, value, unit, color, trackColor, referenceMax }: NutritionRingProps) {
  const pct = referenceMax > 0 ? Math.min(100, (value / referenceMax) * 100) : 0;
  const data = [{ v: pct }, { v: 100 - pct }];

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-[4.5rem] w-[4.5rem]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="v"
              innerRadius={25}
              outerRadius={34}
              startAngle={90}
              endAngle={-270}
              stroke="none"
              cornerRadius={8}
              isAnimationActive={false}
            >
              <Cell fill={color} />
              <Cell fill={trackColor} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-base font-extrabold text-text-primary">
            {Math.round(value)}
            {unit && <span className="ml-0.5 text-xs font-bold text-text-secondary">{unit}</span>}
          </span>
        </div>
      </div>
      <span className="max-w-[4.5rem] text-center text-xs font-semibold leading-tight text-text-secondary">
        {label}
      </span>
    </div>
  );
}

function Badge({ text }: { text: string }) {
  return (
    <span className="rounded-full bg-brand-primary-light px-3 py-1 text-xs font-medium text-brand-primary">
      {text}
    </span>
  );
}

export function RecipeDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const { t, locale } = useTranslation();
  const loc = useLocalized();

  const recipe = useMemo(() => (id ? recipesById.get(id) : undefined), [id]);
  // Falls back to the custom-recipe store when the id isn't in the static catalogue — a
  // user-authored recipe (see CustomRecipe) reuses this same /recipe/:id route and sheet.
  const customRecipe = useCustomRecipeStore((state) => (id ? state.getById(id) : undefined));
  const removeCustomRecipe = useCustomRecipeStore((state) => state.removeRecipe);
  const profile = useAccountStore((state) => state.getActiveProfile());
  const updateProfile = useAccountStore((state) => state.updateProfile);
  const [servings, setServings] = useState(recipe?.servings ?? customRecipe?.servings ?? 1);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (recipe) setServings(recipe.servings);
    else if (customRecipe) setServings(customRecipe.servings);
  }, [recipe, customRecipe]);

  // Framer Motion can't play an exit animation once React Router has already unmounted the
  // route, so closing plays the reverse animation first and navigates away once it finishes.
  const close = () => setIsClosing(true);

  if (!recipe && !customRecipe) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-surface px-6 text-center">
        <p className="text-text-secondary">{t.common.noResults}</p>
        <button
          type="button"
          onClick={close}
          className="rounded-xl bg-brand-primary px-4 py-2 text-sm font-semibold text-white"
        >
          {t.common.close}
        </button>
      </div>
    );
  }

  const closedPosition = isDesktop ? { opacity: 0, scale: 0.95 } : { y: '100%' };
  const openPosition = isDesktop ? { opacity: 1, scale: 1 } : { y: 0 };

  if (customRecipe && !recipe) {
    const totalTime = customRecipe.prepTime + customRecipe.cookTime;
    const scale = servings / customRecipe.servings;

    const handleDelete = () => {
      removeCustomRecipe(customRecipe.id);
      close();
    };

    return (
      <div
        className={`fixed inset-0 z-50 flex items-end justify-center bg-surface transition-opacity duration-[450ms] lg:items-center lg:p-6 ${
          isClosing ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <motion.div
          initial={closedPosition}
          animate={isClosing ? closedPosition : openPosition}
          transition={{ type: 'tween', duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
          onAnimationComplete={() => {
            if (isClosing) navigate(-1);
          }}
          className="relative flex h-svh w-full max-w-lg flex-col overflow-y-auto rounded-t-3xl bg-surface lg:h-auto lg:max-h-[85vh] lg:rounded-3xl"
        >
          <div className="relative flex h-56 shrink-0 items-center justify-center bg-brand-primary-light text-brand-primary">
            <CustomRecipeIcon icon={customRecipe.icon} size={72} strokeWidth={1.5} />
            <div className="absolute inset-x-0 top-2 flex justify-center lg:hidden" aria-hidden="true">
              <span className="h-1.5 w-10 rounded-full bg-black/20" />
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={t.common.close}
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-md transition-colors hover:bg-black/35 active:scale-95"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex flex-col gap-5 px-5 pb-8 pt-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-2xl font-bold text-text-primary">{customRecipe.name}</h1>
                <button
                  type="button"
                  onClick={handleDelete}
                  aria-label={t.recipe.deleteRecipe}
                  title={t.recipe.deleteRecipeConfirm}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-text-secondary transition-all hover:border-danger hover:text-danger active:scale-95"
                >
                  <Trash2 size={18} />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-secondary px-3 py-1 text-xs font-medium text-text-secondary">
                  <Clock size={12} aria-hidden="true" />
                  {totalTime} {t.plan.minutes}
                </span>
              </div>
            </div>

            <NumberStepper
              label={t.recipe.servings}
              value={servings}
              onChange={setServings}
              min={1}
              max={20}
            />

            {customRecipe.ingredients.length > 0 && (
              <div>
                <h2 className="mb-2 text-base font-bold text-text-primary">{t.recipe.ingredients}</h2>
                <ul className="flex flex-col divide-y divide-border">
                  {customRecipe.ingredients.map((ingredient, index) => {
                    const scaledAmount = ingredient.amount * scale;
                    const displayAmount = Number.isInteger(scaledAmount)
                      ? scaledAmount
                      : Math.round(scaledAmount * 10) / 10;
                    return (
                      <li key={index} className="flex items-center gap-3 py-2.5">
                        <span className="flex-1 text-sm text-text-primary">{ingredient.name}</span>
                        {(ingredient.amount > 0 || ingredient.unit) && (
                          <span className="shrink-0 text-sm font-medium text-text-secondary">
                            {displayAmount} {ingredient.unit}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div>
              <h2 className="mb-2 text-base font-bold text-text-primary">{t.recipe.steps}</h2>
              <ol className="flex flex-col gap-3">
                {customRecipe.steps.map((step, index) => (
                  <li key={index} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-xs font-bold text-brand-primary">
                      {index + 1}
                    </span>
                    <p className="text-sm leading-relaxed text-text-primary">{step}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  // Reaching here means recipe is set: the two branches above already returned for "neither
  // found" and "custom recipe only".
  if (!recipe) return null;

  const isFavorite = profile?.likedRecipeIds.includes(recipe.id) ?? false;
  const toggleFavorite = () => {
    if (!profile) return;
    const likedRecipeIds = isFavorite
      ? profile.likedRecipeIds.filter((recipeId) => recipeId !== recipe.id)
      : [...profile.likedRecipeIds, recipe.id];
    updateProfile(profile.id, { likedRecipeIds });
  };

  const scale = servings / recipe.servings;
  const totalTime = recipe.prepTime + recipe.cookTime;
  const nutrition = recipe.nutrition;

  // trackColor is each ring's own color at ~15% strength (Tailwind's 100-shade for that same
  // hue), matching the brand-primary/brand-primary-light pairing already used across the app.
  const rings: NutritionRingProps[] = [
    { label: t.plan.calories, value: nutrition.calories * scale, unit: '', color: '#2d9f6f', trackColor: '#e8f5ee', referenceMax: 800 },
    { label: t.plan.protein, value: nutrition.protein * scale, unit: 'g', color: '#0ea5e9', trackColor: '#e0f2fe', referenceMax: 45 },
    { label: t.plan.carbs, value: nutrition.carbs * scale, unit: 'g', color: '#f59e0b', trackColor: '#fef3c7', referenceMax: 80 },
    { label: t.plan.fat, value: nutrition.fat * scale, unit: 'g', color: '#ec4899', trackColor: '#fce7f3', referenceMax: 35 },
  ];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-surface transition-opacity duration-[450ms] lg:items-center lg:p-6 ${
        isClosing ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <motion.div
        initial={closedPosition}
        animate={isClosing ? closedPosition : openPosition}
        transition={{ type: 'tween', duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
        onAnimationComplete={() => {
          if (isClosing) navigate(-1);
        }}
        className="relative flex h-svh w-full max-w-lg flex-col overflow-y-auto rounded-t-3xl bg-surface lg:h-auto lg:max-h-[85vh] lg:rounded-3xl"
      >
        <div className="relative h-56 shrink-0">
          <RecipeThumb recipe={recipe} emojiSize="text-[80px]" className="h-full w-full" />
          {/* Genre cue for the mobile sheet, matching BottomSheet's handle — desktop renders as a
              centered dialog instead, so it never needs one. */}
          <div className="absolute inset-x-0 top-2 flex justify-center lg:hidden" aria-hidden="true">
            <span className="h-1.5 w-10 rounded-full bg-white/70" />
          </div>
          <button
            type="button"
            onClick={close}
            aria-label={t.common.close}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/25 text-white backdrop-blur-md transition-colors hover:bg-black/35 active:scale-95"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-5 px-5 pb-8 pt-5">
          <div>
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-2xl font-bold text-text-primary">{loc(recipe.name)}</h1>
              <button
                type="button"
                onClick={toggleFavorite}
                aria-label={isFavorite ? t.recipe.removeFavorite : t.recipe.addFavorite}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all active:scale-95 ${
                  isFavorite
                    ? 'border-brand-primary bg-brand-primary-light text-brand-primary'
                    : 'border-border text-text-secondary hover:border-text-tertiary hover:text-text-primary'
                }`}
              >
                <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            </div>
            <p className="mt-1 text-sm text-text-secondary">{loc(recipe.description)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-full bg-surface-secondary px-3 py-1 text-xs font-medium text-text-secondary">
                {cuisineLabel(recipe.cuisine, locale)}
              </span>
              <span className="rounded-full bg-surface-secondary px-3 py-1 text-xs font-medium text-text-secondary">
                {t.recipe.difficulty[recipe.difficulty]}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-surface-secondary px-3 py-1 text-xs font-medium text-text-secondary">
                <Clock size={12} aria-hidden="true" />
                {totalTime} {t.plan.minutes}
              </span>
            </div>
          </div>

          {(recipe.aipCompatible || recipe.seleniumRich || recipe.omega3Rich) && (
            <div className="flex flex-wrap gap-2">
              {recipe.aipCompatible && <Badge text={t.recipe.aipBadge} />}
              {recipe.seleniumRich && <Badge text={t.recipe.seleniumBadge} />}
              {recipe.omega3Rich && <Badge text={t.recipe.omega3Badge} />}
            </div>
          )}

          <div className="grid grid-cols-4 gap-3">
            {rings.map((ring) => (
              <NutritionRing key={ring.label} {...ring} />
            ))}
          </div>

          <NumberStepper
            label={t.recipe.servings}
            value={servings}
            onChange={setServings}
            min={1}
            max={20}
          />

          <div>
            <h2 className="mb-2 text-base font-bold text-text-primary">{t.recipe.ingredients}</h2>
            <IngredientList ingredients={recipe.ingredients} scale={scale} />
          </div>

          <div>
            <h2 className="mb-2 text-base font-bold text-text-primary">{t.recipe.steps}</h2>
            <StepList steps={recipe.steps} />
          </div>
        </div>
      </motion.div>
    </div>
  );
}
