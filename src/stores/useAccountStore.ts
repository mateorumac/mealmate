import { nanoid } from 'nanoid';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { calculateCalorieTarget } from '../engine/nutritionCalculator';
import type { Account, AccountSettings, Profile } from '../types/account';

const DEFAULT_SETTINGS: AccountSettings = {
  numberOfPeople: 2,
  mealsPerDay: 3,
  planStartDay: 0,
  locale: 'en',
};

const DEFAULT_BIOMETRICS = {
  sex: 'other' as const,
  age: 30,
  heightCm: 170,
  weightKg: 70,
  activityLevel: 'moderate' as const,
};

function createDefaultProfile(): Profile {
  return {
    id: nanoid(),
    name: '',
    avatar: '🙂',

    allergies: [],
    intolerances: [],
    healthConditions: [],
    hashimotoMode: undefined,
    reintroducedFoods: [],

    dietaryPreference: 'omnivore',
    goal: 'maintain',

    ...DEFAULT_BIOMETRICS,
    dailyCalorieTarget: calculateCalorieTarget({ ...DEFAULT_BIOMETRICS, goal: 'maintain' }),
    macroTargets: { protein: 120, carbs: 220, fat: 70 },

    swipeHistory: [],
    likedRecipeIds: [],
    dislikedRecipeIds: [],

    cuisinePreferences: [],
    flavorPreferences: [],
    preferredPrepTime: 30,

    pickiness: 'normal',
    dislikedIngredients: [],
    safeIngredients: [],

    hasCompletedSwipeOnboarding: false,
    swipeOnboardingCount: 0,
  };
}

function createDefaultAccount(email: string): Account {
  const defaultProfile = createDefaultProfile();
  return {
    email,
    createdAt: new Date().toISOString(),
    activeProfileId: defaultProfile.id,
    profiles: [defaultProfile],
    settings: { ...DEFAULT_SETTINGS },
  };
}

interface AccountState {
  accounts: Account[];
  activeEmail: string | null;

  login: (email: string) => void;
  createProfile: (profileData: Partial<Profile>) => void;
  updateProfile: (profileId: string, updates: Partial<Profile>) => void;
  deleteProfile: (profileId: string) => void;
  setActiveProfile: (profileId: string) => void;
  getActiveAccount: () => Account | null;
  getActiveProfile: () => Profile | null;
  getAllActiveProfiles: () => Profile[];
  updateSettings: (settings: Partial<AccountSettings>) => void;
  logout: () => void;
}

export const useAccountStore = create<AccountState>()(
  persist(
    (set, get) => ({
      accounts: [],
      activeEmail: null,

      login: (email) => {
        const normalizedEmail = email.trim().toLowerCase();
        const existing = get().accounts.find(
          (account) => account.email.toLowerCase() === normalizedEmail,
        );
        if (existing) {
          set({ activeEmail: existing.email });
          return;
        }
        const newAccount = createDefaultAccount(normalizedEmail);
        set((state) => ({
          accounts: [...state.accounts, newAccount],
          activeEmail: newAccount.email,
        }));
      },

      createProfile: (profileData) => {
        const { activeEmail } = get();
        if (!activeEmail) return;
        const newProfile: Profile = { ...createDefaultProfile(), ...profileData };
        set((state) => ({
          accounts: state.accounts.map((account) =>
            account.email === activeEmail
              ? { ...account, profiles: [...account.profiles, newProfile] }
              : account,
          ),
        }));
      },

      updateProfile: (profileId, updates) => {
        const { activeEmail } = get();
        if (!activeEmail) return;
        set((state) => ({
          accounts: state.accounts.map((account) =>
            account.email === activeEmail
              ? {
                  ...account,
                  profiles: account.profiles.map((profile) =>
                    profile.id === profileId ? { ...profile, ...updates } : profile,
                  ),
                }
              : account,
          ),
        }));
      },

      deleteProfile: (profileId) => {
        const { activeEmail } = get();
        if (!activeEmail) return;
        set((state) => ({
          accounts: state.accounts.map((account) => {
            if (account.email !== activeEmail) return account;
            if (account.profiles.length <= 1) return account;
            const profiles = account.profiles.filter((profile) => profile.id !== profileId);
            const activeProfileId =
              account.activeProfileId === profileId
                ? profiles[0].id
                : account.activeProfileId;
            return { ...account, profiles, activeProfileId };
          }),
        }));
      },

      setActiveProfile: (profileId) => {
        const { activeEmail } = get();
        if (!activeEmail) return;
        set((state) => ({
          accounts: state.accounts.map((account) =>
            account.email === activeEmail ? { ...account, activeProfileId: profileId } : account,
          ),
        }));
      },

      getActiveAccount: () => {
        const { accounts, activeEmail } = get();
        if (!activeEmail) return null;
        return accounts.find((account) => account.email === activeEmail) ?? null;
      },

      getActiveProfile: () => {
        const account = get().getActiveAccount();
        if (!account) return null;
        return account.profiles.find((profile) => profile.id === account.activeProfileId) ?? null;
      },

      getAllActiveProfiles: () => {
        const account = get().getActiveAccount();
        return account ? account.profiles : [];
      },

      updateSettings: (settings) => {
        const { activeEmail } = get();
        if (!activeEmail) return;
        set((state) => ({
          accounts: state.accounts.map((account) =>
            account.email === activeEmail
              ? { ...account, settings: { ...account.settings, ...settings } }
              : account,
          ),
        }));
      },

      logout: () => set({ activeEmail: null }),
    }),
    { name: 'mealmate_accounts' },
  ),
);
