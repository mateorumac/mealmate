import { nanoid } from 'nanoid';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { calculateCalorieTarget } from '../engine/nutritionCalculator';
import { resolveHousehold, type Household } from '../engine/household';
import type { Account, AccountSettings, Profile, ProfileNutrition } from '../types/account';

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

function defaultNutrition(): ProfileNutrition {
  return {
    goal: 'maintain',
    ...DEFAULT_BIOMETRICS,
    dailyCalorieTarget: calculateCalorieTarget({ ...DEFAULT_BIOMETRICS, goal: 'maintain' }),
    macroTargets: { protein: 120, carbs: 220, fat: 70 },
  };
}

/** A brand-new profile is a constraints-only member shape by default — `createProfile` (owner
 * creation) and MemberOnboardingPage both start from this and layer on what they need. */
function createDefaultProfile(): Profile {
  return {
    id: nanoid(),
    name: '',
    avatar: '🙂',
    role: 'member',

    allergies: [],
    intolerances: [],
    healthConditions: [],
    hashimotoMode: undefined,
    reintroducedFoods: [],

    dietaryPreference: 'omnivore',
    pickiness: 'normal',
    dislikedIngredients: [],
    safeIngredients: [],

    swipeHistory: [],
    likedRecipeIds: [],
    dislikedRecipeIds: [],

    cuisinePreferences: [],
    flavorPreferences: [],
    preferredPrepTime: 30,

    hasCompletedSwipeOnboarding: false,
    swipeOnboardingCount: 0,
  };
}

function createDefaultAccount(email: string): Account {
  const defaultProfile: Profile = { ...createDefaultProfile(), role: 'owner', nutrition: defaultNutrition() };
  return {
    email,
    createdAt: new Date().toISOString(),
    ownerProfileId: defaultProfile.id,
    activeProfileId: defaultProfile.id,
    profiles: [defaultProfile],
    settings: { ...DEFAULT_SETTINGS },
  };
}

// --- v1 (pre-household-model) persisted shapes, used only by the migration below ---
interface LegacyProfileV1 {
  id: string;
  name: string;
  avatar: string;
  allergies: Profile['allergies'];
  intolerances: Profile['intolerances'];
  healthConditions: Profile['healthConditions'];
  hashimotoMode?: Profile['hashimotoMode'];
  reintroducedFoods?: string[];
  dietaryPreference: Profile['dietaryPreference'];
  goal: ProfileNutrition['goal'];
  sex: ProfileNutrition['sex'];
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ProfileNutrition['activityLevel'];
  dailyCalorieTarget: number;
  macroTargets: ProfileNutrition['macroTargets'];
  swipeHistory: Profile['swipeHistory'];
  likedRecipeIds: string[];
  dislikedRecipeIds: string[];
  cuisinePreferences: Profile['cuisinePreferences'];
  flavorPreferences: Profile['flavorPreferences'];
  preferredPrepTime: number;
  pickiness: Profile['pickiness'];
  dislikedIngredients: string[];
  safeIngredients: string[];
  hasCompletedSwipeOnboarding: boolean;
  swipeOnboardingCount: number;
}
interface LegacyAccountV1 {
  email: string;
  createdAt: string;
  activeProfileId: string;
  profiles: LegacyProfileV1[];
  settings: AccountSettings;
}

/** Reads the owner-id hint straight out of raw localStorage rather than via `usePlanStore` —
 * zustand persist migrations for independent stores run in unspecified order relative to each
 * other, so `usePlanStore`'s own migration may not have run yet. Tolerates both the pre-rename
 * (`profileId`) and post-rename (`ownerProfileId`) field name, since this account migration and
 * the plan-store migration (see usePlanStore.ts) are not ordered relative to each other either. */
function readOwnerIdHintFromRawPlans(): string | null {
  try {
    const raw = localStorage.getItem('mealmate_plans');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: { plans?: Array<Record<string, unknown>> } };
    const firstPlan = parsed.state?.plans?.[0];
    if (!firstPlan) return null;
    const id = (firstPlan.ownerProfileId ?? firstPlan.profileId) as string | undefined;
    return id ?? null;
  } catch {
    return null;
  }
}

function migrateAccount(account: LegacyAccountV1, ownerIdHint: string | null): Account {
  // Defensive fallback for corrupt persisted data: a pathological account with zero profiles has
  // no owner to derive, so return it unchanged (cast through) rather than let `profiles[0]` throw
  // during rehydration. The exact recovery shape doesn't matter — this should never happen in
  // practice — it just must not crash the store.
  if (account.profiles.length === 0) {
    return account as unknown as Account;
  }
  const ownerSource: LegacyProfileV1 =
    (ownerIdHint ? account.profiles.find((p) => p.id === ownerIdHint) : undefined) ??
    account.profiles[0];

  const profiles: Profile[] = account.profiles.map((legacy) => {
    const {
      goal,
      sex,
      age,
      heightCm,
      weightKg,
      activityLevel,
      dailyCalorieTarget,
      macroTargets,
      ...constraintsAndTastes
    } = legacy;
    const isOwner = legacy.id === ownerSource.id;
    const base: Profile = { ...constraintsAndTastes, role: isOwner ? 'owner' : 'member' };
    if (!isOwner) return base;
    return { ...base, nutrition: { goal, sex, age, heightCm, weightKg, activityLevel, dailyCalorieTarget, macroTargets } };
  });

  return {
    email: account.email,
    createdAt: account.createdAt,
    ownerProfileId: ownerSource.id,
    activeProfileId: account.activeProfileId,
    profiles,
    settings: account.settings, // numberOfPeople left as stored — may legitimately exceed profiles.length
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
  /** The account's owner profile — throws nothing; returns null only if no account is active. */
  getOwnerProfile: () => Profile | null;
  /** Convenience wrapper around resolveHousehold(getActiveAccount()) for UI code. Returns null
   * only if no account is active — an active account with a broken owner still throws, since
   * that's the unrecoverable state resolveHousehold guards against. */
  getHousehold: () => Household | null;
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
            if (account.ownerProfileId === profileId) return account; // the owner can't be deleted
            const profiles = account.profiles.filter((profile) => profile.id !== profileId);
            const activeProfileId =
              account.activeProfileId === profileId ? account.ownerProfileId : account.activeProfileId;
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

      getOwnerProfile: () => {
        const account = get().getActiveAccount();
        if (!account) return null;
        return account.profiles.find((profile) => profile.id === account.ownerProfileId) ?? null;
      },

      getHousehold: () => {
        const account = get().getActiveAccount();
        if (!account) return null;
        return resolveHousehold(account);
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
    {
      name: 'mealmate_accounts',
      version: 2,
      migrate: (persistedState, version) => {
        if (version >= 2) return persistedState as AccountState;
        const state = persistedState as { accounts: LegacyAccountV1[]; activeEmail: string | null };
        const ownerIdHint = readOwnerIdHintFromRawPlans();
        return {
          ...state,
          accounts: state.accounts.map((account) => migrateAccount(account, ownerIdHint)),
        } as AccountState;
      },
    },
  ),
);
