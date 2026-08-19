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

export type ProfileRole = 'owner' | 'member';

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

/** Calorie/protein/macro targets and the biometrics behind them. Lives only on the household's
 * owner profile — see Profile.nutrition. */
export interface ProfileNutrition {
  goal: Goal;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  // Biometrics feed dailyCalorieTarget via the Mifflin-St Jeor formula (see
  // engine/nutritionCalculator.ts#calculateCalorieTarget). dailyCalorieTarget itself stays a
  // plain stored number so the user can manually override the computed estimate.
  dailyCalorieTarget: number;
  macroTargets: MacroTargets;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  role: ProfileRole;

  // Constraints — every profile has these.
  allergies: Allergen[];
  intolerances: Allergen[];
  healthConditions: HealthCondition[];
  hashimotoMode?: HashimotoMode;
  reintroducedFoods?: string[];
  dietaryPreference: DietaryPreference;
  pickiness: Pickiness;
  dislikedIngredients: string[];
  safeIngredients: string[];

  // Tastes — every profile may have these; empty until they swipe.
  swipeHistory: SwipeHistoryEntry[];
  likedRecipeIds: string[];
  dislikedRecipeIds: string[];
  cuisinePreferences: Cuisine[];
  flavorPreferences: FlavorProfile[];
  preferredPrepTime: number;
  hasCompletedSwipeOnboarding: boolean;
  swipeOnboardingCount: number;

  /** Present if and only if role === 'owner'. */
  nutrition?: ProfileNutrition;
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
  ownerProfileId: string;
  /** UI state only — which profile is being viewed/edited on ProfilePage. Must never feed plan
   * generation; see engine/household.ts#resolveHousehold. */
  activeProfileId: string;
  profiles: Profile[];
  settings: AccountSettings;
}
