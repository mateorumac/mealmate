import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface GroceryState {
  checkedItems: Record<string, boolean>;

  toggleItem: (key: string) => void;
  clearChecks: (planId: string) => void;
  isChecked: (key: string) => boolean;
}

export const useGroceryStore = create<GroceryState>()(
  persist(
    (set, get) => ({
      checkedItems: {},

      toggleItem: (key) => {
        set((state) => ({
          checkedItems: { ...state.checkedItems, [key]: !state.checkedItems[key] },
        }));
      },

      clearChecks: (planId) => {
        const prefix = `${planId}:`;
        set((state) => {
          const checkedItems: Record<string, boolean> = {};
          for (const [key, value] of Object.entries(state.checkedItems)) {
            if (!key.startsWith(prefix)) checkedItems[key] = value;
          }
          return { checkedItems };
        });
      },

      isChecked: (key) => Boolean(get().checkedItems[key]),
    }),
    { name: 'mealmate_grocery' },
  ),
);
