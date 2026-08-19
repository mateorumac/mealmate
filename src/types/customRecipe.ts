import type { MealType } from './common';
import type { NutritionInfo } from './recipe';

/** A recipe a user typed in themselves. Deliberately lighter than `Recipe`: it has no
 * cuisine/allergen/AIP data, so it never enters the Discover swipe deck. It also stays out of
 * the meal-plan engine entirely until `nutrition` and `mealType` are filled in — those are the
 * only two things the engine needs to place and count it. There's still no allergen data even
 * once it's plan-eligible, so it's included on trust: the user wrote the recipe themselves and
 * is assumed to already know whether they can eat it (see the safety note shown on the form). */
export interface CustomIngredient {
  name: string;
  amount: number;
  unit: string;
}

export interface CustomRecipe {
  id: string;
  profileId: string;
  /** A CustomRecipeIconKey (see utils/customRecipeIcons) — kept as `string` here so a future
   * icon-set change or an unrecognized legacy value degrades to the default icon instead of
   * failing to load. */
  icon: string;
  name: string;
  prepTime: number;
  cookTime: number;
  servings: number;
  ingredients: CustomIngredient[];
  steps: string[];
  createdAt: string;
  /** Per-serving nutrition. Optional — set this and `mealType` together to make the recipe
   * eligible for weekly meal plan generation (see engine/customRecipeAdapter.ts). */
  nutrition?: NutritionInfo;
  /** Which meal slots this recipe can fill. Required alongside `nutrition` for plan eligibility. */
  mealType?: MealType[];
}
