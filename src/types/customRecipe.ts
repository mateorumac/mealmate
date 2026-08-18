/** A recipe a user typed in themselves. Deliberately lighter than `Recipe`: it has no
 * cuisine/allergen/nutrition/AIP data, so it never enters the Discover swipe deck or the
 * meal-plan filtering engine — it's a personal reference list, not catalogue content. */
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
}
