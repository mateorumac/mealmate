import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MealPlan } from '../types/plan';

interface PlanState {
  plans: MealPlan[];
  activePlanId: string | null;

  setPlan: (plan: MealPlan) => void;
  setActivePlan: (planId: string) => void;
  getActivePlan: () => MealPlan | null;
  swapMeal: (planId: string, dayDate: string, mealId: string, newRecipeId: string) => void;
  lockMeal: (planId: string, mealId: string) => void;
  unlockMeal: (planId: string, mealId: string) => void;
}

export const usePlanStore = create<PlanState>()(
  persist(
    (set, get) => ({
      plans: [],
      activePlanId: null,

      setPlan: (plan) => {
        set((state) => {
          const exists = state.plans.some((p) => p.id === plan.id);
          return {
            plans: exists
              ? state.plans.map((p) => (p.id === plan.id ? plan : p))
              : [...state.plans, plan],
            activePlanId: plan.id,
          };
        });
      },

      setActivePlan: (planId) => set({ activePlanId: planId }),

      getActivePlan: () => {
        const { plans, activePlanId } = get();
        if (!activePlanId) return null;
        return plans.find((plan) => plan.id === activePlanId) ?? null;
      },

      swapMeal: (planId, dayDate, mealId, newRecipeId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id !== planId
              ? plan
              : {
                  ...plan,
                  days: plan.days.map((day) =>
                    day.date !== dayDate
                      ? day
                      : {
                          ...day,
                          meals: day.meals.map((meal) =>
                            meal.id === mealId
                              ? { ...meal, recipeId: newRecipeId, locked: false }
                              : meal,
                          ),
                        },
                  ),
                },
          ),
        }));
      },

      lockMeal: (planId, mealId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id !== planId
              ? plan
              : {
                  ...plan,
                  days: plan.days.map((day) => ({
                    ...day,
                    meals: day.meals.map((meal) =>
                      meal.id === mealId ? { ...meal, locked: true } : meal,
                    ),
                  })),
                },
          ),
        }));
      },

      unlockMeal: (planId, mealId) => {
        set((state) => ({
          plans: state.plans.map((plan) =>
            plan.id !== planId
              ? plan
              : {
                  ...plan,
                  days: plan.days.map((day) => ({
                    ...day,
                    meals: day.meals.map((meal) =>
                      meal.id === mealId ? { ...meal, locked: false } : meal,
                    ),
                  })),
                },
          ),
        }));
      },
    }),
    { name: 'mealmate_plans' },
  ),
);
