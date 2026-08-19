import type { MealType } from './common';

export interface PlannedMeal {
  id: string;
  recipeId: string;
  mealType: MealType;
  servings: number;
  locked: boolean;
}

export interface DayPlan {
  date: string;
  meals: PlannedMeal[];
}

export interface MealPlan {
  id: string;
  ownerProfileId: string;
  weekStartDate: string;
  days: DayPlan[];
  createdAt: string;
  /** Hash over the household's hard-constraint surface at generation time — see
   * engine/household.ts#householdSignature. Absent (undefined) reads as stale. */
  householdSignature?: string;
}

export interface HistoryEntry {
  id: string;
  recipeId: string;
  mealType: MealType;
  date: string;
}
