import { useMemo } from 'react';
import { allRecipes, recipesById as catalogueRecipesById } from '../data/allRecipes';
import { toEngineRecipes } from '../engine/customRecipeAdapter';
import { useCustomRecipeStore } from '../stores/useCustomRecipeStore';
import type { Recipe } from '../types/recipe';

/**
 * The static catalogue plus every plan-eligible custom recipe (nutrition + mealType set — see
 * customRecipeAdapter), so anything that displays or totals a meal plan's recipes finds a match
 * whether the plan picked a catalogue recipe or one of the user's own. Components that only ever
 * read the catalogue (Discover, RecipeDetailPage's catalogue branch) can keep using
 * `data/allRecipes` directly — this is for anything downstream of plan generation.
 */
export function useMergedRecipes(): { recipes: Recipe[]; recipesById: Map<string, Recipe> } {
  const customRecipes = useCustomRecipeStore((state) => state.recipes);

  return useMemo(() => {
    const engineCustomRecipes = toEngineRecipes(customRecipes);
    if (engineCustomRecipes.length === 0) {
      return { recipes: allRecipes, recipesById: catalogueRecipesById };
    }
    const recipes = [...allRecipes, ...engineCustomRecipes];
    const recipesById = new Map(catalogueRecipesById);
    for (const recipe of engineCustomRecipes) recipesById.set(recipe.id, recipe);
    return { recipes, recipesById };
  }, [customRecipes]);
}
