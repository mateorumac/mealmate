import type {
  ActivityLevel,
  Allergen,
  Cuisine,
  DietaryPreference,
  FlavorProfile,
  Goal,
  HashimotoMode,
  HealthCondition,
  Locale,
  Pickiness,
  Sex,
} from './common';

export interface MacroTargets {
  protein: number;
  carbs: number;
  fat: number;
}

export interface SwipeHistoryEntry {
  recipeId: string;
  liked: boolean;
  timestamp: string;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;

  allergies: Allergen[];
  intolerances: Allergen[];
  healthConditions: HealthCondition[];
  hashimotoMode?: HashimotoMode;
  reintroducedFoods?: string[];

  dietaryPreference: DietaryPreference;
  goal: Goal;

  // Biometrics used to estimate dailyCalorieTarget via the Mifflin-St Jeor formula
  // (see engine/nutritionCalculator.ts#calculateCalorieTarget). dailyCalorieTarget itself
  // stays a plain stored number so the user can manually override the computed estimate.
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;

  dailyCalorieTarget: number;
  macroTargets: MacroTargets;

  swipeHistory: SwipeHistoryEntry[];
  likedRecipeIds: string[];
  dislikedRecipeIds: string[];

  cuisinePreferences: Cuisine[];
  flavorPreferences: FlavorProfile[];
  preferredPrepTime: number;

  pickiness: Pickiness;
  dislikedIngredients: string[];
  safeIngredients: string[];

  hasCompletedSwipeOnboarding: boolean;
  swipeOnboardingCount: number;
}

export interface AccountSettings {
  numberOfPeople: number;
  mealsPerDay: number;
  /** 0 = Monday .. 6 = Sunday */
  planStartDay: number;
  locale: Locale;
}

export interface Account {
  email: string;
  createdAt: string;
  activeProfileId: string;
  profiles: Profile[];
  settings: AccountSettings;
}
