import type { CustomRecipe } from '../types/customRecipe';
import type { Difficulty, Recipe } from '../types/recipe';

/** Same easy/medium/hard cutoffs used when processing the Spoonacular catalogue
 * (see scripts/process-recipes.ts#mapDifficulty), reused here for consistency. */
function estimateDifficulty(totalMinutes: number): Difficulty {
  if (totalMinutes <= 20) return 'easy';
  if (totalMinutes <= 45) return 'medium';
  return 'hard';
}

/**
 * Adapts a user's CustomRecipe into the shape the plan-generation engine works with, filling
 * every field the engine or its UI needs but a custom recipe was never asked for (cuisine,
 * allergens, dietary tags, ...) with permissive defaults. Returns null when the recipe hasn't
 * been given nutrition + a mealType yet — those two are what the form requires before a recipe
 * can actually be scheduled (see AddRecipeSheet).
 *
 * Defaulting `allergens` to `[]` and `dietaryTags` to `['omnivore']` means this recipe passes
 * every allergen/diet filter unconditionally: there's no data to filter on. That's accepted by
 * design — the user wrote the recipe themselves and is assumed to know whether they can eat it
 * (the Add Recipe form carries a note saying as much).
 */
export function toEngineRecipe(recipe: CustomRecipe): Recipe | null {
  if (!recipe.nutrition || !recipe.mealType || recipe.mealType.length === 0) return null;

  return {
    id: recipe.id,
    emoji: '🍽️',
    name: { hr: recipe.name, en: recipe.name },
    description: { hr: '', en: '' },
    mealType: recipe.mealType,
    cuisine: 'international',
    prepTime: recipe.prepTime,
    cookTime: recipe.cookTime,
    servings: recipe.servings,
    difficulty: estimateDifficulty(recipe.prepTime + recipe.cookTime),
    ingredients: recipe.ingredients.map((ingredient) => ({
      name: { hr: ingredient.name, en: ingredient.name },
      amount: ingredient.amount,
      unit: ingredient.unit,
    })),
    steps: recipe.steps.map((step) => ({ hr: step, en: step })),
    nutrition: recipe.nutrition,
    allergens: [],
    dietaryTags: ['omnivore'],
    flavorProfile: [],
    tags: [],
    aipCompatible: false,
    inflammatoryScore: 0,
    isPickyEaterSafe: true,
    nightshadeIngredients: [],
    seleniumRich: false,
    omega3Rich: false,
    isCroatianTraditional: false,
    isUserRecipe: true,
  };
}

/** Adapts every plan-eligible custom recipe (nutrition + mealType set), dropping the rest. */
export function toEngineRecipes(customRecipes: CustomRecipe[]): Recipe[] {
  return customRecipes.reduce<Recipe[]>((acc, recipe) => {
    const adapted = toEngineRecipe(recipe);
    if (adapted) acc.push(adapted);
    return acc;
  }, []);
}
