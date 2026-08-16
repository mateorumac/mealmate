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
  profileId: string;
  weekStartDate: string;
  days: DayPlan[];
  createdAt: string;
}

export interface HistoryEntry {
  id: string;
  profileId: string;
  recipeId: string;
  mealType: MealType;
  date: string;
}
