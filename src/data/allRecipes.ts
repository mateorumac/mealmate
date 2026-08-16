import recipesData from './recipes.json';
import type { Recipe } from '../types/recipe';

/** The full merged recipe catalogue (starter + Croatian + translated Spoonacular batches). */
export const allRecipes: Recipe[] = recipesData as Recipe[];

/** Fast id -> Recipe lookup, built once and shared across the app. */
export const recipesById: Map<string, Recipe> = new Map(allRecipes.map((recipe) => [recipe.id, recipe]));
