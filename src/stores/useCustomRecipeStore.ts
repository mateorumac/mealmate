import { nanoid } from 'nanoid';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CustomRecipe } from '../types/customRecipe';

interface CustomRecipeState {
  recipes: CustomRecipe[];

  addRecipe: (profileId: string, recipe: Omit<CustomRecipe, 'id' | 'profileId' | 'createdAt'>) => void;
  removeRecipe: (id: string) => void;
  getForProfile: (profileId: string) => CustomRecipe[];
  getById: (id: string) => CustomRecipe | undefined;
}

export const useCustomRecipeStore = create<CustomRecipeState>()(
  persist(
    (set, get) => ({
      recipes: [],

      addRecipe: (profileId, recipe) => {
        const newRecipe: CustomRecipe = {
          ...recipe,
          id: nanoid(),
          profileId,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ recipes: [newRecipe, ...state.recipes] }));
      },

      removeRecipe: (id) => {
        set((state) => ({ recipes: state.recipes.filter((recipe) => recipe.id !== id) }));
      },

      getForProfile: (profileId) => get().recipes.filter((recipe) => recipe.profileId === profileId),

      getById: (id) => get().recipes.find((recipe) => recipe.id === id),
    }),
    { name: 'mealmate_custom_recipes' },
  ),
);
