import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Locale } from '../types/common';

interface LanguageState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set, get) => ({
      locale: 'en',
      setLocale: (locale) => set({ locale }),
      toggleLocale: () =>
        set({ locale: get().locale === 'hr' ? 'en' : 'hr' }),
    }),
    { name: 'mealmate-language' },
  ),
);
