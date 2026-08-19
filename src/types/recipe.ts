import type {
  Allergen,
  Cuisine,
  DietaryPreference,
  FlavorProfile,
  GroceryCategory,
  LocalizedString,
  MealType,
} from './common';

export interface Ingredient {
  name: LocalizedString;
  amount: number;
  unit: string;
  category?: GroceryCategory;
}

export interface NutritionInfo {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  sodium: number;
}

export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Recipe {
  id: string;
  emoji: string;
  /** Spoonacular-sourced recipes carry a photo; hand-written recipes fall back to `emoji`. */
  imageUrl?: string;
  name: LocalizedString;
  description: LocalizedString;
  mealType: MealType[];
  cuisine: Cuisine;
  prepTime: number;
  cookTime: number;
  servings: number;
  difficulty: Difficulty;
  ingredients: Ingredient[];
  steps: LocalizedString[];
  nutrition: NutritionInfo;
  allergens: Allergen[];
  dietaryTags: DietaryPreference[];
  flavorProfile: FlavorProfile[];
  tags: string[];

  /** Autoimmune Protocol (AIP) compatibility, relevant to the Hashimoto elimination phase. */
  aipCompatible: boolean;
  /** -1 (anti-inflammatory) to 1 (inflammatory). */
  inflammatoryScore: number;
  isPickyEaterSafe: boolean;
  nightshadeIngredients: string[];
  seleniumRich: boolean;
  omega3Rich: boolean;
  isCroatianTraditional: boolean;
  /** Set on recipes adapted from a user's own CustomRecipe (see engine/customRecipeAdapter.ts)
   * so the scorer can weight them heavily — the user added it themselves, so they want it. */
  isUserRecipe?: boolean;
}
