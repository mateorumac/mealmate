import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HistoryEntry } from '../types/plan';

const MAX_HISTORY_DAYS = 14;

interface HistoryState {
  entries: HistoryEntry[];

  addEntries: (newEntries: HistoryEntry[]) => void;
  getRecentRecipeIds: (days: number) => Set<string>;
  pruneOldEntries: () => void;
  getAllEntries: () => HistoryEntry[];
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set, get) => ({
      entries: [],

      addEntries: (newEntries) => {
        set((state) => ({ entries: [...state.entries, ...newEntries] }));
      },

      getRecentRecipeIds: (days) => {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        const ids = get().entries
          .filter((entry) => new Date(entry.date).getTime() >= cutoff)
          .map((entry) => entry.recipeId);
        return new Set(ids);
      },

      pruneOldEntries: () => {
        const cutoff = Date.now() - MAX_HISTORY_DAYS * 24 * 60 * 60 * 1000;
        set((state) => ({
          entries: state.entries.filter((entry) => new Date(entry.date).getTime() >= cutoff),
        }));
      },

      getAllEntries: () => get().entries,
    }),
    { name: 'mealmate_history' },
  ),
);
