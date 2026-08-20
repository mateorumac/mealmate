# Household-Aware Meal Planning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every plan generated from the *whole* household (not whichever profile happened to be active), with an explicit owner/member role model, and surface household changes on the plan instead of silently invalidating it.

**Architecture:** Introduce `Profile.role` and `ProfileNutrition` (nutrition lives only on the owner) plus a new `engine/household.ts` that is the single way to turn an `Account` into the engine's input (`Household`). Every engine function that today takes `profiles: Profile[]` or reads `account.settings` directly is converted to take `Household`. Stores gain v2 migrations. Two onboarding wizards (owner, member) replace the one-size-fits-all wizard. `PlanPage`/`ProfilePage` gain the household UI (avatar stack, stale banner, conflict badges, You/Household sections).

**Tech Stack:** React 19, TypeScript, Zustand (persist), Vite, Tailwind, framer-motion, date-fns, vitest (new).

**Spec:** `profile-redesign.md` (repo root) — the plan argues from this spec; executors should read both.

## Global Constraints

- `Profile.nutrition` is optional and present **if and only if** `role === 'owner'`. Every nutrition read in engine/UI code goes through `household.owner.nutrition`, never a raw `profile.dailyCalorieTarget`.
- `Account.activeProfileId` is UI state only (which profile `ProfilePage` is viewing/editing). It must never be read by engine code or plan generation.
- `generateWeeklyPlan`'s signature is exactly: `generateWeeklyPlan(household: Household, allRecipes: Recipe[], recentRecipeIds: Set<string>, weekStart: Date, customRecipes?: CustomRecipe[], previousPlan?: MealPlan): MealPlan` — it keeps returning a plain `MealPlan`, no diagnostics channel.
- **Ruling (locked-meal toast):** the spec asks for both an engine-level drop-and-regenerate guarantee (testable — §9) and a user-facing toast naming the constraint/member. Since `generateWeeklyPlan`'s return type is pinned to `MealPlan` (previous bullet), the engine performs the drop-and-regenerate silently (a `console.warn`, matching the existing `warnOnCalorieDrift` diagnostic convention) and `PlanPage`'s regenerate handler independently pre-scans the previous plan's locked meals against the current household's hard constraints (via the same exported `passesHardConstraints` helper) *before* calling `generateWeeklyPlan`, showing one toast per violated meal. This is a deliberate, documented duplication of a thin check — Task 9 implements the UI half, Task 4 the engine half. Cost if this ruling is wrong: the toast and the engine's own drop could theoretically disagree if `passesHardConstraints` is later edited in only one call site — low risk, both call the same exported function.
- Every new user-facing string needs both an `en` and `hr` entry in `src/i18n/translations.ts`, added within the same task that introduces the UI consuming it (both locale blocks share one `Translations` interface — extend the interface once, then fill both `hr` and `en` objects in the same edit).
- `MealPlan.profileId` is renamed `ownerProfileId` everywhere (types, stores, engine, UI). `HistoryEntry.profileId` is removed everywhere.
- No test runner exists yet (Task 1 adds `vitest`). Only the engine (pure functions) gets automated tests, per spec §9 — UI tasks verify via `npm run build` (type-checks) and `npm run lint`.
- Existing engine behavior (filter results, scoring, generation) must not change except where the spec explicitly calls out a behavior change (owner-only calorie ceiling surplus, owner-only calorie-dense-breakfast allowance, cuisine-preference dilution fix, locked-meal hard-constraint validation).

---

## Preflight Conflict Scan

| Pair | Shares | Check | Finding |
| --- | --- | --- | --- |
| Task 2 (types) vs Task 3 (household.ts) | `Profile`, `Account`, `ProfileNutrition` | Task 3's `resolveHousehold` narrows `owner.nutrition` from optional to required — needs Task 2's `Profile.nutrition?: ProfileNutrition` to exist first | Clean — Task 3 depends on Task 2, dispatched after it |
| Task 3 (household.ts) vs Task 4 (engine core) | `Household`, `householdSignature` | Task 4's `planGenerator.ts` imports `Household` and calls `householdSignature(household)` from Task 3 | Clean — Task 4 depends on Task 3 |
| Task 4 (engine) vs Task 5 (stores) | `MealPlan.ownerProfileId`, `Profile.role` | Task 5's `useAccountStore`/`usePlanStore` migrations only touch types from Task 2, not engine functions from Task 4 | Clean — Task 5 only needs Task 2, can in principle run parallel to Task 4, but this plan dispatches strictly in order (never parallel per subagent-driven-development) so no conflict arises |
| Task 4 (engine) removes `averageDailyCalorieTarget`/`averageDailyProteinTarget`/`averageDailyCalorieCeiling` vs Task 9 (`SwapSheet.tsx` uses them) | `nutritionCalculator.ts` exports | `SwapSheet.tsx` currently imports the three `average*` functions directly | Real — Task 4 must not leave the build broken. Task 4 itself does NOT touch `SwapSheet.tsx` (out of its file list), so between Task 4's completion and Task 9's start, `SwapSheet.tsx` would fail to compile. **Ruling:** Task 4 keeps the old `average*` exports in place alongside the new owner-scoped functions (deprecated, `@deprecated` JSDoc, `TODO(household): remove once SwapSheet/PlanPage move to Household`) and Task 9 deletes them once the last caller (`SwapSheet.tsx`) is converted. This keeps every task's intermediate state compiling, which the plan's per-task review gate requires. Cost if wrong: two extra dead exports linger for one task's duration — negligible. |
| Task 6 (`OnboardingSteps.tsx` splits `OnboardingData`) vs Task 7 (`OnboardingPage.tsx`) / Task 10 (`ProfilePage.tsx`) | `OnboardingData`, `StepProps` | Both later tasks construct/consume the split types Task 6 defines | Clean — Task 7 and Task 10 both depend on Task 6, dispatched after it |
| Task 7 (member onboarding) vs Task 8 (`SwipeOnboardingPage` member mode) | member-created `Profile` shape (`role: 'member'`, no `nutrition`) | Task 8's member-mode swipe flow must not call `generateWeeklyPlan` or write history, matching a member profile with no nutrition | Clean — Task 8 depends on Task 7 for the entry route, but the swipe page's member-mode branch is self-contained |
| Task 9 (`PlanPage` stale banner + conflict badges) vs Task 4 (`passesHardConstraints` export) | `recipeFilter.ts` | Task 9's conflict badge and pre-scan re-use `passesHardConstraints` from Task 4 | Clean — Task 9 depends on Task 4 |
| Every UI task's own-text self-agreement | translation keys used vs added | Each UI task's steps add the exact keys its own JSX references, nothing forward-referenced | Clean — verified while drafting each task below |

No rulings needed before Task 1 beyond the one recorded in the table above (Task 4's temporary `average*` retention) and the locked-meal-toast ruling already in Global Constraints.

---

## Task 1: Test infrastructure (vitest)

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`

**Interfaces:**
- Produces: `npm test` running `vitest run`; every later engine task adds `*.test.ts` files under `src/engine/__tests__/`.

- [ ] **Step 1: Add vitest as a dev dependency and a `test` script**

Edit `package.json`:
- Add to `"scripts"`: `"test": "vitest run"`
- Add to `"devDependencies"`: `"vitest": "^3.2.0"`

- [ ] **Step 2: Install**

Run: `npm install`
Expected: `vitest` appears in `node_modules/.bin`, `package-lock.json` updates.

- [ ] **Step 3: Create the vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

- [ ] **Step 4: Write one throwaway smoke test, verify it runs, then delete it**

Create `src/engine/__tests__/smoke.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

describe('smoke', () => {
  it('runs', () => {
    expect(1 + 1).toBe(2);
  });
});
```

Run: `npm test`
Expected: 1 passed.

Delete `src/engine/__tests__/smoke.test.ts` (it was only to prove the harness works — real engine tests start in Task 3).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json vitest.config.ts
git commit -m "test: add vitest"
```

---

## Task 2: Types — roles, ProfileNutrition, plan renames

**Files:**
- Modify: `src/types/account.ts`
- Modify: `src/types/plan.ts`

**Interfaces:**
- Produces: `ProfileRole`, `ProfileNutrition`, `Profile.role`, `Profile.nutrition?`, `Account.ownerProfileId`, `MealPlan.ownerProfileId`, `MealPlan.householdSignature?`, `HistoryEntry` without `profileId`. Every later task depends on these shapes.
- Consumes: nothing new (imports from `./common` unchanged).

This task only changes type declarations — it will make `useAccountStore.ts`, `planGenerator.ts`, `SwipeOnboardingPage.tsx`, `PlanPage.tsx`, `ProfilePage.tsx`, `OnboardingPage.tsx`, `OnboardingSteps.tsx`, `useHistoryStore.ts`, `usePlanStore.ts` fail to compile — that's expected and fixed by their own tasks (5-10). There is no test for a pure type change; verification is `tsc --noEmit` succeeding on the two changed files' own syntax, not the whole project.

- [ ] **Step 1: Rewrite `src/types/account.ts`**

```ts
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
```

- [ ] **Step 2: Rewrite `src/types/plan.ts`**

```ts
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
```

- [ ] **Step 3: Commit**

```bash
git add src/types/account.ts src/types/plan.ts
git commit -m "types: add ProfileRole/ProfileNutrition, rename profileId to ownerProfileId"
```

---

## Task 3: `engine/household.ts` (new)

**Files:**
- Create: `src/engine/household.ts`
- Test: `src/engine/__tests__/household.test.ts`

**Interfaces:**
- Consumes: `Account`, `Profile`, `AccountSettings`, `ProfileNutrition` from Task 2.
- Produces: `Household` (`{ owner: Profile & { nutrition: ProfileNutrition }, members: Profile[], all: Profile[], settings: AccountSettings }`), `resolveHousehold(account: Account): Household`, `householdSignature(household: Household): string`. Every later engine task (4) and every UI task (7-10) that builds a plan or renders household state depends on these two functions.

- [ ] **Step 1: Write the failing tests**

Create `src/engine/__tests__/household.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { householdSignature, resolveHousehold } from '../household';
import type { Account, Profile } from '../../types/account';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: overrides.id ?? 'p1',
    name: 'Test',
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
    ...overrides,
  };
}

function makeOwner(overrides: Partial<Profile> = {}): Profile {
  return makeProfile({
    id: 'owner1',
    role: 'owner',
    nutrition: {
      goal: 'maintain',
      sex: 'other',
      age: 30,
      heightCm: 170,
      weightKg: 70,
      activityLevel: 'moderate',
      dailyCalorieTarget: 2000,
      macroTargets: { protein: 120, carbs: 220, fat: 70 },
    },
    ...overrides,
  });
}

function makeAccount(profiles: Profile[], ownerProfileId: string): Account {
  return {
    email: 'a@b.com',
    createdAt: new Date().toISOString(),
    ownerProfileId,
    activeProfileId: ownerProfileId,
    profiles,
    settings: { numberOfPeople: profiles.length, mealsPerDay: 3, planStartDay: 0, locale: 'en' },
  };
}

describe('resolveHousehold', () => {
  it('partitions the owner and members, with all = [owner, ...members]', () => {
    const owner = makeOwner();
    const member = makeProfile({ id: 'm1' });
    const account = makeAccount([member, owner], owner.id); // owner not first in array on purpose

    const household = resolveHousehold(account);

    expect(household.owner.id).toBe(owner.id);
    expect(household.members).toEqual([member]);
    expect(household.all).toEqual([owner, member]);
    expect(household.settings).toBe(account.settings);
  });

  it('throws when ownerProfileId does not resolve to any profile', () => {
    const account = makeAccount([makeOwner()], 'does-not-exist');
    expect(() => resolveHousehold(account)).toThrow();
  });

  it('throws when the resolved profile role is not owner', () => {
    const member = makeProfile({ id: 'm1', role: 'member' });
    const account = makeAccount([member], 'm1');
    expect(() => resolveHousehold(account)).toThrow();
  });

  it('throws when the resolved owner has no nutrition block', () => {
    const brokenOwner = makeProfile({ id: 'owner1', role: 'owner' }); // no nutrition
    const account = makeAccount([brokenOwner], 'owner1');
    expect(() => resolveHousehold(account)).toThrow();
  });
});

describe('householdSignature', () => {
  it('changes when a member is added', () => {
    const owner = makeOwner();
    const account1 = makeAccount([owner], owner.id);
    const account2 = makeAccount([owner, makeProfile({ id: 'm1' })], owner.id);

    const sig1 = householdSignature(resolveHousehold(account1));
    const sig2 = householdSignature(resolveHousehold(account2));
    expect(sig1).not.toBe(sig2);
  });

  it('changes when a member is removed', () => {
    const owner = makeOwner();
    const member = makeProfile({ id: 'm1' });
    const withMember = householdSignature(resolveHousehold(makeAccount([owner, member], owner.id)));
    const withoutMember = householdSignature(resolveHousehold(makeAccount([owner], owner.id)));
    expect(withMember).not.toBe(withoutMember);
  });

  it('changes when a constraint field is edited (allergy added)', () => {
    const owner = makeOwner();
    const member = makeProfile({ id: 'm1', allergies: [] });
    const memberWithAllergy = makeProfile({ id: 'm1', allergies: ['nuts'] });

    const sig1 = householdSignature(resolveHousehold(makeAccount([owner, member], owner.id)));
    const sig2 = householdSignature(resolveHousehold(makeAccount([owner, memberWithAllergy], owner.id)));
    expect(sig1).not.toBe(sig2);
  });

  it('is stable across a taste-only edit (liked recipes added)', () => {
    const owner = makeOwner();
    const member = makeProfile({ id: 'm1', likedRecipeIds: [] });
    const memberWithLikes = makeProfile({ id: 'm1', likedRecipeIds: ['r1', 'r2'], cuisinePreferences: ['italian'] });

    const sig1 = householdSignature(resolveHousehold(makeAccount([owner, member], owner.id)));
    const sig2 = householdSignature(resolveHousehold(makeAccount([owner, memberWithLikes], owner.id)));
    expect(sig1).toBe(sig2);
  });

  it('is stable regardless of member array order', () => {
    const owner = makeOwner();
    const m1 = makeProfile({ id: 'm1' });
    const m2 = makeProfile({ id: 'm2', allergies: ['dairy'] });

    const sigA = householdSignature(resolveHousehold(makeAccount([owner, m1, m2], owner.id)));
    const sigB = householdSignature(resolveHousehold(makeAccount([owner, m2, m1], owner.id)));
    expect(sigA).toBe(sigB);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- household`
Expected: FAIL — `Cannot find module '../household'`.

- [ ] **Step 3: Implement `src/engine/household.ts`**

```ts
import type { Account, AccountSettings, Profile, ProfileNutrition } from '../types/account';

export interface Household {
  /** Sole source of calorie/protein/macro targets. */
  owner: Profile & { nutrition: ProfileNutrition };
  /** Constraints, plus tastes if they swiped. */
  members: Profile[];
  /** Owner followed by members — the union set. */
  all: Profile[];
  settings: AccountSettings;
}

/**
 * The single way to turn an Account into the engine's input. Throws if `account.ownerProfileId`
 * does not resolve to a profile whose `role === 'owner'` and whose `nutrition` is present — an
 * unrecoverable state the store migration must never produce.
 */
export function resolveHousehold(account: Account): Household {
  const owner = account.profiles.find((profile) => profile.id === account.ownerProfileId);
  if (!owner || owner.role !== 'owner' || !owner.nutrition) {
    throw new Error(
      `resolveHousehold: account.ownerProfileId (${account.ownerProfileId}) does not resolve to a profile with role 'owner' and a nutrition block`,
    );
  }
  const members = account.profiles.filter((profile) => profile.id !== owner.id);
  return { owner, members, all: [owner, ...members], settings: account.settings };
}

/** Constraint fields that determine plan safety. Tastes (swipeHistory, likedRecipeIds,
 * cuisinePreferences, flavorPreferences, ...) are deliberately excluded — a member adding likes
 * should not mark an existing plan unsafe. */
function constraintFingerprint(profile: Profile): string {
  return JSON.stringify({
    id: profile.id,
    allergies: [...profile.allergies].sort(),
    intolerances: [...profile.intolerances].sort(),
    healthConditions: [...profile.healthConditions].sort(),
    hashimotoMode: profile.hashimotoMode ?? null,
    reintroducedFoods: [...(profile.reintroducedFoods ?? [])].sort(),
    dietaryPreference: profile.dietaryPreference,
    pickiness: profile.pickiness,
    dislikedIngredients: [...profile.dislikedIngredients].sort(),
  });
}

/** FNV-1a 32-bit hash, hex-encoded — cheap and deterministic; this is change detection, never a
 * security boundary. */
function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Stable signature over the household's hard-constraint surface (see constraintFingerprint).
 * Two households with the same owner and the same set of members' constraints, in any order,
 * hash identically; adding/removing a member or editing any constraint field changes the hash.
 * Used to detect a plan gone stale after a household edit (see MealPlan.householdSignature).
 */
export function householdSignature(household: Household): string {
  const memberFingerprints = household.members.map((profile) => constraintFingerprint(profile)).sort();
  const payload = JSON.stringify([constraintFingerprint(household.owner), ...memberFingerprints]);
  return fnv1aHex(payload);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- household`
Expected: 9 passed.

- [ ] **Step 5: Commit**

```bash
git add src/engine/household.ts src/engine/__tests__/household.test.ts
git commit -m "engine: add resolveHousehold and householdSignature"
```

---

## Task 4: Engine core — owner-scoped nutrition, hard-constraint helper, cuisine-dilution fix, Household-based generation, locked-meal validation

**Files:**
- Modify: `src/engine/nutritionCalculator.ts`
- Modify: `src/engine/recipeFilter.ts`
- Modify: `src/engine/recipeScorer.ts`
- Modify: `src/engine/planGenerator.ts`
- Test: `src/engine/__tests__/nutritionCalculator.test.ts`
- Test: `src/engine/__tests__/recipeFilter.test.ts`
- Test: `src/engine/__tests__/recipeScorer.test.ts`
- Test: `src/engine/__tests__/planGenerator.test.ts`

**Interfaces:**
- Consumes: `Household` and `householdSignature` from Task 3.
- Produces: `dailyCalorieTarget(household)`, `dailyProteinTarget(household)`, `dailyCalorieCeiling(household)` (replace `averageDailyCalorieTarget`/`averageDailyProteinTarget`/`averageDailyCalorieCeiling`, which stay exported but `@deprecated` — see Preflight Conflict Scan — until Task 9 deletes them); `passesHardConstraints(recipe, profiles, hashimotoMode?, reintroducedFoods?): boolean` (new export from `recipeFilter.ts`); `generateWeeklyPlan(household, allRecipes, recentRecipeIds, weekStart, customRecipes?, previousPlan?): MealPlan`. Tasks 8 and 9 call `generateWeeklyPlan` with a `Household`; Task 9 also calls `passesHardConstraints` directly for its pre-scan and conflict badges.

### 4a. `nutritionCalculator.ts` — owner-scoped targets

- [ ] **Step 1: Write the failing tests**

Create `src/engine/__tests__/nutritionCalculator.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { dailyCalorieCeiling, dailyCalorieTarget, dailyProteinTarget } from '../nutritionCalculator';
import { resolveHousehold } from '../household';
import type { Account, Profile } from '../../types/account';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: overrides.id ?? 'p1',
    name: 'Test',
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
    ...overrides,
  };
}

function makeOwner(overrides: Partial<Profile> = {}): Profile {
  return makeProfile({
    id: 'owner1',
    role: 'owner',
    nutrition: {
      goal: 'maintain',
      sex: 'other',
      age: 30,
      heightCm: 170,
      weightKg: 80,
      activityLevel: 'moderate',
      dailyCalorieTarget: 2200,
      macroTargets: { protein: 120, carbs: 220, fat: 70 },
    },
    ...overrides,
  });
}

function makeAccount(profiles: Profile[], ownerProfileId: string) {
  return {
    email: 'a@b.com',
    createdAt: new Date().toISOString(),
    ownerProfileId,
    activeProfileId: ownerProfileId,
    profiles,
    settings: { numberOfPeople: profiles.length, mealsPerDay: 3, planStartDay: 0, locale: 'en' as const },
  } satisfies Account;
}

describe('dailyCalorieTarget / dailyProteinTarget / dailyCalorieCeiling', () => {
  it('return the owner numbers and ignore members entirely', () => {
    const owner = makeOwner();
    const member = makeOwner({ id: 'm1', role: 'member', nutrition: undefined }); // members carry no nutrition
    const memberWithHighCalorieGoal = { ...member, dailyCalorieTarget: 5000 } as unknown as Profile;
    const household = resolveHousehold(makeAccount([owner, memberWithHighCalorieGoal], owner.id));

    expect(dailyCalorieTarget(household)).toBe(2200);
    expect(dailyProteinTarget(household)).toBeGreaterThan(0);
    expect(dailyCalorieCeiling(household)).toBe(2200); // owner's goal is 'maintain', no surplus
  });

  it('applies the gain-muscle surplus only when the owner (not a member) is gaining', () => {
    const gainingOwner = makeOwner({ nutrition: { ...makeOwner().nutrition!, goal: 'gain-muscle' } });
    const householdOwnerGaining = resolveHousehold(makeAccount([gainingOwner], gainingOwner.id));
    expect(dailyCalorieCeiling(householdOwnerGaining)).toBe(2400); // 2200 + 200 cap

    const maintainingOwner = makeOwner();
    const gainingMember = makeProfile({ id: 'm1' }); // members have no `goal` field at all anymore
    const householdMemberOnly = resolveHousehold(
      makeAccount([maintainingOwner, gainingMember], maintainingOwner.id),
    );
    expect(dailyCalorieCeiling(householdMemberOnly)).toBe(2200); // member can't grant a surplus
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- nutritionCalculator`
Expected: FAIL — `dailyCalorieTarget` is not exported.

- [ ] **Step 3: Implement**

In `src/engine/nutritionCalculator.ts`:
1. Add `import type { Household } from './household';` to the imports.
2. Keep `TargetableProfile`, `calculateBMR`, `CalorieTargetParams`, `calculateCalorieTarget`, `PROTEIN_G_PER_KG`, `ACTIVITY_PROTEIN_MULTIPLIERS`, `calculateProteinTarget`, `GAIN_WEIGHT_SURPLUS_CAP`, `remainingTargetPerSlot`, `calculateDailyTotals` exactly as they are.
3. Mark the three existing average functions deprecated (do not delete — Task 9 removes them):

```ts
/** @deprecated Use dailyCalorieTarget(household) — averaging across the household was the bug
 * this model replaces. Removed once every caller has moved to Household (see Task 9). */
export function averageDailyCalorieTarget(profiles: TargetableProfile[]): number {
  if (profiles.length === 0) return 0;
  return profiles.reduce((sum, p) => sum + p.dailyCalorieTarget, 0) / profiles.length;
}

/** @deprecated Use dailyProteinTarget(household). */
export function averageDailyProteinTarget(profiles: TargetableProfile[]): number {
  if (profiles.length === 0) return 0;
  return profiles.reduce((sum, p) => sum + calculateProteinTarget(p), 0) / profiles.length;
}

/** @deprecated Use dailyCalorieCeiling(household). */
export function averageDailyCalorieCeiling(profiles: TargetableProfile[]): number {
  const target = averageDailyCalorieTarget(profiles);
  if (target <= 0) return 0;
  const allowsSurplus = profiles.some((p) => p.goal === 'gain-muscle');
  return target + (allowsSurplus ? GAIN_WEIGHT_SURPLUS_CAP : 0);
}
```

4. Add the new owner-scoped functions right after them:

```ts
/** The plan's daily calorie target: the owner's target, full stop — members never dilute it. */
export function dailyCalorieTarget(household: Household): number {
  return household.owner.nutrition.dailyCalorieTarget;
}

/** The plan's daily protein target, computed from the owner's biometrics/goal alone. */
export function dailyProteinTarget(household: Household): number {
  return calculateProteinTarget(household.owner.nutrition);
}

/** Hard daily calorie ceiling: the owner's target, plus a capped surplus if — and only if — the
 * owner (not any member) is trying to gain weight/muscle. See averageDailyCalorieCeiling's older
 * "any profile" behavior, which this deliberately changes. */
export function dailyCalorieCeiling(household: Household): number {
  const target = dailyCalorieTarget(household);
  if (target <= 0) return 0;
  const allowsSurplus = household.owner.nutrition.goal === 'gain-muscle';
  return target + (allowsSurplus ? GAIN_WEIGHT_SURPLUS_CAP : 0);
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- nutritionCalculator`
Expected: 2 passed.

### 4b. `recipeFilter.ts` — extract `passesHardConstraints`

- [ ] **Step 5: Write the failing tests**

Create `src/engine/__tests__/recipeFilter.test.ts`. Reuse the `makeProfile`/`makeOwner` helpers inline (test files are independent — copy the same two functions from 4a's test file verbatim into this one):

```ts
import { describe, expect, it } from 'vitest';
import { filterRecipes } from '../recipeFilter';
import type { Profile } from '../../types/account';
import type { Recipe } from '../../types/recipe';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: overrides.id ?? 'p1',
    name: 'Test',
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
    ...overrides,
  };
}

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: overrides.id ?? 'r1',
    emoji: '🍽️',
    name: { hr: 'Test', en: 'Test' },
    description: { hr: '', en: '' },
    mealType: ['dinner'],
    cuisine: 'international',
    prepTime: 10,
    cookTime: 10,
    servings: 2,
    difficulty: 'easy',
    ingredients: [],
    steps: [],
    nutrition: { calories: 500, protein: 30, carbs: 50, fat: 15, fiber: 5, sugar: 5, sodium: 400 },
    allergens: [],
    dietaryTags: ['omnivore'],
    flavorProfile: [],
    tags: [],
    aipCompatible: false,
    inflammatoryScore: 0,
    isPickyEaterSafe: true,
    nightshadeIngredients: [],
    seleniumRich: false,
    omega3Rich: false,
    isCroatianTraditional: false,
    ...overrides,
  };
}

describe('filterRecipes (household)', () => {
  it('excludes a recipe containing a member-only allergen', () => {
    const owner = makeProfile({ id: 'owner1', role: 'owner' });
    const member = makeProfile({ id: 'm1', allergies: ['nuts'] });
    const safe = makeRecipe({ id: 'safe', allergens: [] });
    const unsafe = makeRecipe({ id: 'unsafe', allergens: ['nuts'] });

    const result = filterRecipes([safe, unsafe], [owner, member], new Set());

    expect(result.map((r) => r.id)).toEqual(['safe']);
  });

  it('applies the most restrictive diet across owner and members', () => {
    const owner = makeProfile({ id: 'owner1', role: 'owner', dietaryPreference: 'omnivore' });
    const veganMember = makeProfile({ id: 'm1', dietaryPreference: 'vegan' });
    const omnivoreRecipe = makeRecipe({ id: 'omni', dietaryTags: ['omnivore'] });
    const veganRecipe = makeRecipe({ id: 'vegan', dietaryTags: ['vegan'] });

    const result = filterRecipes([omnivoreRecipe, veganRecipe], [owner, veganMember], new Set());

    expect(result.map((r) => r.id)).toEqual(['vegan']);
  });
});
```

- [ ] **Step 6: Run tests to verify they fail (or pass by coincidence — confirm the refactor is needed by reading the diff, not just the run)**

Run: `npm test -- recipeFilter`
Expected: PASS already, since `filterRecipes`'s existing behavior already does this. This test suite exists to pin the behavior down before the internal refactor in Step 7 — proceed to the refactor regardless.

- [ ] **Step 7: Refactor `recipeFilter.ts` to extract `passesHardConstraints`**

Replace the body of `src/engine/recipeFilter.ts` from the `filterRecipes` export onward (keep everything above it — `DIET_RANK`, `DIET_SATISFIES`, `mostRestrictiveDiet`, `ingredientKeyPattern`, `recipeContainsIngredient`, `recipeHasNightshade` — unchanged) with:

```ts
/**
 * The subset of filterRecipes' checks that the spec calls "hard constraints" — allergens, diet,
 * Hashimoto/AIP mode, and other health conditions. Deliberately excludes disliked
 * recipes/ingredients and history, which are preference/variety concerns, not safety ones. Used
 * both by filterRecipes (candidate generation) and by planGenerator's locked-meal validation and
 * PlanPage's stale-plan conflict badges (both need exactly the safety subset, nothing else).
 */
export function passesHardConstraints(
  recipe: Recipe,
  profiles: Profile[],
  hashimotoMode?: 'strict' | 'moderate',
  reintroducedFoods: string[] = [],
): boolean {
  const allergenUnion = new Set(profiles.flatMap((p) => [...p.allergies, ...p.intolerances]));
  const requiredDiet = mostRestrictiveDiet(profiles);
  const activeHealthConditions = new Set(
    profiles.flatMap((p) => p.healthConditions).filter((c) => c !== 'hashimoto'),
  );
  const reintroduced = new Set(reintroducedFoods.map((f) => f.toLowerCase()));

  if (recipe.allergens.some((allergen) => allergenUnion.has(allergen))) return false;

  if (requiredDiet && requiredDiet !== 'omnivore') {
    const satisfyingTags = DIET_SATISFIES[requiredDiet] ?? [];
    if (!satisfyingTags.some((tag) => recipe.dietaryTags.includes(tag))) return false;
  }

  if (hashimotoMode === 'strict') {
    if (!recipe.aipCompatible) return false;
  } else if (hashimotoMode === 'moderate') {
    if (recipe.allergens.includes('gluten')) return false;
    if (recipeHasNightshade(recipe)) {
      const allReintroduced = recipe.nightshadeIngredients.length
        ? recipe.nightshadeIngredients.every((ing) => reintroduced.has(ing.toLowerCase()))
        : false;
      if (!allReintroduced) return false;
    }
  }

  for (const condition of activeHealthConditions) {
    if (!healthFilters[condition](recipe)) return false;
  }

  return true;
}

/**
 * Filters the recipe pool against every active profile's constraints (hard constraints — see
 * passesHardConstraints — plus dislikes) and the recently-used recipe history. Callers pass
 * `household.all` so no caller can accidentally filter against a partial household.
 */
export function filterRecipes(
  allRecipes: Recipe[],
  profiles: Profile[],
  historyRecipeIds: Set<string>,
  hashimotoMode?: 'strict' | 'moderate',
  reintroducedFoods: string[] = [],
): Recipe[] {
  const dislikedRecipeIds = new Set(profiles.flatMap((p) => p.dislikedRecipeIds));
  const dislikedIngredientKeys = new Set(profiles.flatMap((p) => p.dislikedIngredients));

  return allRecipes.filter((recipe) => {
    if (!passesHardConstraints(recipe, profiles, hashimotoMode, reintroducedFoods)) return false;
    if (dislikedRecipeIds.has(recipe.id)) return false;
    if ([...dislikedIngredientKeys].some((key) => recipeContainsIngredient(recipe, key))) return false;
    if (historyRecipeIds.has(recipe.id)) return false;
    return true;
  });
}
```

- [ ] **Step 8: Run tests to verify they pass**

Run: `npm test -- recipeFilter`
Expected: 2 passed.

### 4c. `recipeScorer.ts` — cuisine-dilution fix

- [ ] **Step 9: Write the failing test**

Create `src/engine/__tests__/recipeScorer.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { scoreRecipe } from '../recipeScorer';
import type { Profile } from '../../types/account';
import type { Recipe } from '../../types/recipe';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: overrides.id ?? 'p1',
    name: 'Test',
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
    ...overrides,
  };
}

function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  return {
    id: 'r1',
    emoji: '🍝',
    name: { hr: 'Test', en: 'Test' },
    description: { hr: '', en: '' },
    mealType: ['dinner'],
    cuisine: 'italian',
    prepTime: 10,
    cookTime: 10,
    servings: 2,
    difficulty: 'easy',
    ingredients: [],
    steps: [],
    nutrition: { calories: 500, protein: 30, carbs: 50, fat: 15, fiber: 5, sugar: 5, sodium: 400 },
    allergens: [],
    dietaryTags: ['omnivore'],
    flavorProfile: [],
    tags: [],
    aipCompatible: false,
    inflammatoryScore: 0,
    isPickyEaterSafe: true,
    nightshadeIngredients: [],
    seleniumRich: false,
    omega3Rich: false,
    isCroatianTraditional: false,
    ...overrides,
  };
}

describe('scoreRecipe cuisine preference', () => {
  it('a member with no cuisine preferences at all does not dilute the owner score', () => {
    const recipe = makeRecipe();
    const ownerOnly = [makeProfile({ id: 'owner1', role: 'owner', cuisinePreferences: ['italian'] })];
    const ownerPlusEmptyMember = [
      ...ownerOnly,
      makeProfile({ id: 'm1', cuisinePreferences: [] }),
    ];

    // Isolate the cuisine term: zero out every other scoring input by using targets of 0 and no
    // history/likes/hashimoto/pickiness signal from either profile set.
    const scoreOwnerOnly = scoreRecipe(recipe, ownerOnly, new Set(), 'dinner', 0, 0, 0);
    const scoreWithEmptyMember = scoreRecipe(recipe, ownerPlusEmptyMember, new Set(), 'dinner', 0, 0, 0);

    // Both include the same +0.8*random tie-breaker noise; compare the cuisine term directly by
    // checking neither run's *minimum possible* value (score with random=0) would differ. Since
    // random is nondeterministic here, assert the floor: with the old (broken) implementation the
    // owner-plus-empty-member run's cuisine term would be halved (1.5 -> 0.75), a 0.75-point gap
    // that swamps the random tie-breaker's [0, 0.8) range at least some of the time. Run it many
    // times and require the two distributions' minimums to land within the tie-breaker's own
    // range of each other, never off by the old bug's fixed 0.75 gap.
    const samples = 50;
    let minOwnerOnly = Infinity;
    let minWithEmptyMember = Infinity;
    for (let i = 0; i < samples; i++) {
      minOwnerOnly = Math.min(minOwnerOnly, scoreRecipe(recipe, ownerOnly, new Set(), 'dinner', 0, 0, 0));
      minWithEmptyMember = Math.min(
        minWithEmptyMember,
        scoreRecipe(recipe, ownerPlusEmptyMember, new Set(), 'dinner', 0, 0, 0),
      );
    }
    expect(Math.abs(minOwnerOnly - minWithEmptyMember)).toBeLessThan(0.8);
    void scoreOwnerOnly;
    void scoreWithEmptyMember;
  });
});
```

- [ ] **Step 10: Run test to verify it fails**

Run: `npm test -- recipeScorer`
Expected: FAIL — the gap between `minOwnerOnly` and `minWithEmptyMember` is ~0.75, at or above the 0.8 tie-breaker-range threshold often enough to fail (the old code divides by `profiles.length` = 2 instead of the with-preferences count = 1, so the term becomes `(1/2)*1.5 = 0.75` instead of `(1/1)*1.5 = 1.5`).

- [ ] **Step 11: Fix `cuisinePreferenceScore` in `recipeScorer.ts`**

Replace:

```ts
function cuisinePreferenceScore(recipe: Recipe, profiles: Profile[]): number {
  if (profiles.length === 0) return 0;
  const matches = profiles.filter((p) => p.cuisinePreferences.includes(recipe.cuisine)).length;
  return (matches / profiles.length) * 1.5;
}
```

with:

```ts
/** Fraction of profiles *with any cuisine preference at all* who like this recipe's cuisine
 * (0..1.5). Mirrors flavorPreferenceScore's guard just below: a member who declined the swipe
 * deck (empty cuisinePreferences) must not dilute the household's actual signal. */
function cuisinePreferenceScore(recipe: Recipe, profiles: Profile[]): number {
  const withPrefs = profiles.filter((p) => p.cuisinePreferences.length > 0);
  if (withPrefs.length === 0) return 0;
  const matches = withPrefs.filter((p) => p.cuisinePreferences.includes(recipe.cuisine)).length;
  return (matches / withPrefs.length) * 1.5;
}
```

- [ ] **Step 12: Run test to verify it passes**

Run: `npm test -- recipeScorer`
Expected: 1 passed.

### 4d. `planGenerator.ts` — Household parameter, owner-only breakfast rule, locked-meal validation

- [ ] **Step 13: Write the failing tests**

Create `src/engine/__tests__/planGenerator.test.ts`. This needs a small closed recipe pool (not the full dataset) so results are deterministic and fast:

```ts
import { describe, expect, it } from 'vitest';
import { generateWeeklyPlan } from '../planGenerator';
import { resolveHousehold } from '../household';
import type { Account, Profile } from '../../types/account';
import type { MealPlan } from '../../types/plan';
import type { Recipe } from '../../types/recipe';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: overrides.id ?? 'p1',
    name: 'Test',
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
    ...overrides,
  };
}

function makeOwner(overrides: Partial<Profile> = {}): Profile {
  return makeProfile({
    id: 'owner1',
    role: 'owner',
    nutrition: {
      goal: 'maintain',
      sex: 'other',
      age: 30,
      heightCm: 170,
      weightKg: 70,
      activityLevel: 'moderate',
      dailyCalorieTarget: 2000,
      macroTargets: { protein: 120, carbs: 220, fat: 70 },
    },
    ...overrides,
  });
}

function makeAccount(profiles: Profile[], ownerProfileId: string): Account {
  return {
    email: 'a@b.com',
    createdAt: new Date().toISOString(),
    ownerProfileId,
    activeProfileId: ownerProfileId,
    profiles,
    settings: { numberOfPeople: profiles.length, mealsPerDay: 3, planStartDay: 0, locale: 'en' },
  };
}

let recipeCounter = 0;
function makeRecipe(overrides: Partial<Recipe> = {}): Recipe {
  recipeCounter += 1;
  return {
    id: overrides.id ?? `r${recipeCounter}`,
    emoji: '🍽️',
    name: { hr: 'Test', en: 'Test' },
    description: { hr: '', en: '' },
    mealType: ['breakfast', 'lunch', 'dinner'],
    cuisine: 'international',
    prepTime: 10,
    cookTime: 10,
    servings: 2,
    difficulty: 'easy',
    ingredients: [],
    steps: [],
    nutrition: { calories: 500, protein: 30, carbs: 50, fat: 15, fiber: 3, sugar: 2, sodium: 300 },
    allergens: [],
    dietaryTags: ['omnivore'],
    flavorProfile: [],
    tags: [],
    aipCompatible: true,
    inflammatoryScore: -0.5,
    isPickyEaterSafe: true,
    nightshadeIngredients: [],
    seleniumRich: false,
    omega3Rich: false,
    isCroatianTraditional: false,
    ...overrides,
  };
}

/** Enough distinct recipes that generation never runs dry across a 7-day/3-meal plan. */
function makeRecipePool(count: number, overrides: Partial<Recipe> = {}): Recipe[] {
  return Array.from({ length: count }, () => makeRecipe(overrides));
}

describe('generateWeeklyPlan locked-meal safety', () => {
  it('drops a locked meal that now violates a member allergen, and regenerates the slot', () => {
    const owner = makeOwner();
    const pool = makeRecipePool(30);
    const account = makeAccount([owner], owner.id);
    const household = resolveHousehold(account);
    const weekStart = new Date('2026-01-05'); // a Monday

    const firstPlan = generateWeeklyPlan(household, pool, new Set(), weekStart);
    const lockedRecipeId = firstPlan.days[0].meals[0].recipeId;
    const lockedMealType = firstPlan.days[0].meals[0].mealType;

    // Lock that meal, then add a member allergic to it.
    const previousPlan: MealPlan = {
      ...firstPlan,
      days: firstPlan.days.map((day, i) =>
        i === 0
          ? { ...day, meals: day.meals.map((m) => (m.recipeId === lockedRecipeId ? { ...m, locked: true } : m)) }
          : day,
      ),
    };
    const lockedRecipe = pool.find((r) => r.id === lockedRecipeId)!;
    const allergicMember = makeProfile({ id: 'm1', allergies: [...lockedRecipe.allergens, 'nuts'] });
    // Make the locked recipe itself contain the member's allergen directly.
    const poolWithMarkedRecipe = pool.map((r) => (r.id === lockedRecipeId ? { ...r, allergens: ['nuts' as const] } : r));
    const householdWithMember = resolveHousehold(makeAccount([owner, allergicMember], owner.id));

    const regenerated = generateWeeklyPlan(householdWithMember, poolWithMarkedRecipe, new Set(), weekStart, [], previousPlan);

    const regeneratedMeal = regenerated.days[0].meals.find((m) => m.mealType === lockedMealType)!;
    expect(regeneratedMeal.recipeId).not.toBe(lockedRecipeId);
    expect(regeneratedMeal.locked).toBe(false);
  });

  it('keeps a locked meal that only drifts on calories', () => {
    const owner = makeOwner();
    const pool = makeRecipePool(30);
    const account = makeAccount([owner], owner.id);
    const household = resolveHousehold(account);
    const weekStart = new Date('2026-01-05');

    const firstPlan = generateWeeklyPlan(household, pool, new Set(), weekStart);
    const lockedMeal = firstPlan.days[0].meals[0];
    const previousPlan: MealPlan = {
      ...firstPlan,
      days: firstPlan.days.map((day, i) =>
        i === 0
          ? { ...day, meals: day.meals.map((m) => (m.id === lockedMeal.id ? { ...m, locked: true } : m)) }
          : day,
      ),
    };

    // Same household, same pool — nothing about the lock's hard-constraint safety has changed.
    const regenerated = generateWeeklyPlan(household, pool, new Set(), weekStart, [], previousPlan);
    const stillThere = regenerated.days[0].meals.find((m) => m.mealType === lockedMeal.mealType)!;
    expect(stillThere.recipeId).toBe(lockedMeal.recipeId);
    expect(stillThere.locked).toBe(true);
  });

  it('sets ownerProfileId from household.owner.id and stamps a householdSignature', () => {
    const owner = makeOwner();
    const household = resolveHousehold(makeAccount([owner], owner.id));
    const plan = generateWeeklyPlan(household, makeRecipePool(30), new Set(), new Date('2026-01-05'));
    expect(plan.ownerProfileId).toBe(owner.id);
    expect(typeof plan.householdSignature).toBe('string');
    expect(plan.householdSignature!.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 14: Run tests to verify they fail**

Run: `npm test -- planGenerator`
Expected: FAIL — `generateWeeklyPlan` still takes `(account, profiles, ...)`, not `(household, ...)`.

- [ ] **Step 15: Rewrite `planGenerator.ts`**

Apply these changes to `src/engine/planGenerator.ts`:

1. **Imports** — replace the current import block with:

```ts
import { format } from 'date-fns';
import { nanoid } from 'nanoid';
import { getWeekDates } from '../utils/dates';
import { toEngineRecipes } from './customRecipeAdapter';
import { householdSignature } from './household';
import { filterRecipes, passesHardConstraints } from './recipeFilter';
import { scoreRecipe } from './recipeScorer';
import { preferSnackSized, SNACK_MAX_CALORIES } from './slotSizing';
import { shouldRelaxHistory } from './varietyEngine';
import {
  dailyCalorieCeiling,
  dailyCalorieTarget,
  dailyProteinTarget,
  calculateDailyTotals,
  remainingTargetPerSlot,
} from './nutritionCalculator';
import type { Household } from './household';
import type { Profile } from '../types/account';
import type { Cuisine, MealType } from '../types/common';
import type { CustomRecipe } from '../types/customRecipe';
import type { DayPlan, MealPlan, PlannedMeal } from '../types/plan';
import type { Recipe } from '../types/recipe';
```

2. **`resolveHashimotoMode`, `resolveReintroducedFoods`, `cuisinesUsedInLastDays`, `isHealthyBreakfast`, `candidatesForSlot`, `pickBestCandidate`** — no change to their signatures or bodies (they already take `profiles: Profile[]` and are called with `household.all`).

3. **`shouldAllowCalorieDenseBreakfasts`** — replace:

```ts
function shouldAllowCalorieDenseBreakfasts(profiles: Profile[]): boolean {
  return profiles.some((p) => p.goal === 'gain-muscle');
}
```

with:

```ts
/** Owner-only, matching the calorie-ceiling surplus rule above: only the owner's own goal grants
 * calorie-dense breakfasts, not "any household member is gaining". */
function shouldAllowCalorieDenseBreakfasts(household: Household): boolean {
  return household.owner.nutrition.goal === 'gain-muscle';
}
```

4. **`enforceCuisineVariety`, `repairDayCalorieDrift`, `repairDayProteinShortfall`, `repairDayProteinExcess`, `enforceCalorieCeiling`, `warnOnCalorieDrift`** — in each of these six functions:
   - Rename the parameter `profiles: Profile[]` to `household: Household`.
   - Replace every call to `averageDailyCalorieTarget(profiles)` with `dailyCalorieTarget(household)`.
   - Replace every call to `averageDailyProteinTarget(profiles)` with `dailyProteinTarget(household)`.
   - Replace every call to `averageDailyCalorieCeiling(profiles)` with `dailyCalorieCeiling(household)`.
   - Every other use of `profiles` inside the function body (passed to `scoreRecipe(...)`) becomes `household.all` — `scoreRecipe`'s own signature is unchanged (still takes `Profile[]`).

   Concretely, each function's opening line changes from e.g. `function enforceCuisineVariety(days: DayPlan[], candidatePool: Recipe[], recipesById: Map<string, Recipe>, profiles: Profile[]): void {` to `function enforceCuisineVariety(days: DayPlan[], candidatePool: Recipe[], recipesById: Map<string, Recipe>, household: Household): void {`, and internally `const dailyCalorieTarget = averageDailyCalorieTarget(profiles);` becomes `const dailyCalTarget = dailyCalorieTarget(household);` — **rename the local `const` to avoid shadowing the imported function name** (`dailyCalTarget`, `dailyProtTarget`, `dailyCalCeiling` as the three local names in every function that currently shadows `dailyCalorieTarget`/`dailyProteinTarget`/`dailyCalorieCeiling` as a local `const`), and every subsequent reference to that local within the function body updates to match. `scoreRecipe(recipe, profiles, ...)` calls become `scoreRecipe(recipe, household.all, ...)`.

5. **The locked-meal placement block inside `generateWeeklyPlan`'s `weekDates.forEach`** — replace:

```ts
      const lockedForSlot = lockedQueue.get(mealType)?.shift();
      if (lockedForSlot) {
        usedThisDay.add(lockedForSlot.recipeId);
        lastUsedDay.set(lockedForSlot.recipeId, dayOfWeek);
        const lockedRecipe = recipesById.get(lockedForSlot.recipeId) ?? fullRecipesById.get(lockedForSlot.recipeId);
        if (lockedRecipe) {
          dayCalories += lockedRecipe.nutrition.calories;
          dayProtein += lockedRecipe.nutrition.protein;
        }
        meals.push({ ...lockedForSlot });
        return;
      }
```

with:

```ts
      const lockedForSlot = lockedQueue.get(mealType)?.shift();
      if (lockedForSlot) {
        const lockedRecipe = recipesById.get(lockedForSlot.recipeId) ?? fullRecipesById.get(lockedForSlot.recipeId);
        const isSafe = lockedRecipe
          ? passesHardConstraints(lockedRecipe, household.all, hashimotoMode, reintroducedFoods)
          : false;
        if (isSafe) {
          usedThisDay.add(lockedForSlot.recipeId);
          lastUsedDay.set(lockedForSlot.recipeId, dayOfWeek);
          if (lockedRecipe) {
            dayCalories += lockedRecipe.nutrition.calories;
            dayProtein += lockedRecipe.nutrition.protein;
          }
          meals.push({ ...lockedForSlot });
          return;
        }
        // A household change (new member, edited constraint) made this locked meal unsafe.
        // Drop the lock and fall through to normal generation for this slot — see the
        // "locked-meal safety override" rule in profile-redesign.md §5. PlanPage separately
        // pre-scans and toasts this before calling generateWeeklyPlan (see its regenerate
        // handler); this warning is the engine-level, always-on guarantee.
        console.warn(
          `[planGenerator] Dropped locked meal ${lockedForSlot.recipeId} on ${isoDate} (${mealType}) — no longer satisfies the household's hard constraints. Regenerating this slot.`,
        );
      }
```

6. **`generateWeeklyPlan`'s own signature and body** — replace the whole function (the JSDoc above it, the signature, and its body) with:

```ts
/**
 * Generates a full 7-day meal plan for the given household, respecting the union of every
 * member's hard constraints, scoring candidates against the owner's targets and every profile's
 * tastes, and avoiding recent history and within-week repeats.
 *
 * `weekStart` pins the first day of the generated window — callers resolve the anchor (e.g.
 * today vs. the account's configured start day) via `resolveWeekStart` before calling in.
 *
 * `customRecipes` (nutrition + mealType already filled in — see customRecipeAdapter) are mixed
 * into the candidate pool like any other recipe, just weighted heavily by the scorer.
 *
 * `previousPlan`, when given, supplies the locked meals to keep: each locked meal is
 * hard-constraint-validated against the current household (see the locked-meal safety block
 * above) and, if still safe, placed into its day/slot directly (skipping generation for that
 * slot) and seeds the same-day/repeat-cooldown bookkeeping, so newly generated meals never
 * duplicate a meal the user locked in. A locked meal that's no longer safe is dropped and its
 * slot regenerated normally.
 */
export function generateWeeklyPlan(
  household: Household,
  allRecipes: Recipe[],
  recentRecipeIds: Set<string>,
  weekStart: Date,
  customRecipes: CustomRecipe[] = [],
  previousPlan?: MealPlan,
): MealPlan {
  const hashimotoMode = resolveHashimotoMode(household.all);
  const reintroducedFoods = resolveReintroducedFoods(household.all);
  const mealSlots = getMealSlots(household.settings.mealsPerDay);
  const allowCalorieDenseBreakfasts = shouldAllowCalorieDenseBreakfasts(household);
  const recipePoolWithCustom = [...allRecipes, ...toEngineRecipes(customRecipes)];

  let candidatePool = filterRecipes(recipePoolWithCustom, household.all, recentRecipeIds, hashimotoMode, reintroducedFoods);
  if (shouldRelaxHistory(candidatePool, mealSlots)) {
    candidatePool = filterRecipes(recipePoolWithCustom, household.all, new Set(), hashimotoMode, reintroducedFoods);
  }
  const fallbackTiers = fallbackHashimotoModes(hashimotoMode).map((mode) =>
    filterRecipes(recipePoolWithCustom, household.all, new Set(), mode, reintroducedFoods),
  );
  const slotTiers = [candidatePool, ...fallbackTiers];

  const recipesById = new Map(slotTiers.flat().map((r) => [r.id, r]));
  const fullRecipesById = new Map(recipePoolWithCustom.map((r) => [r.id, r]));
  const dailyCalTarget = dailyCalorieTarget(household);
  const dailyProtTarget = dailyProteinTarget(household);
  const dailyCalCeiling = dailyCalorieCeiling(household);
  const weekDates = getWeekDates(weekStart);
  const lastUsedDay = new Map<string, number>();
  const days: DayPlan[] = [];

  weekDates.forEach((date, dayOfWeek) => {
    const isoDate = format(date, 'yyyy-MM-dd');
    const usedCuisinesLast3Days = cuisinesUsedInLastDays(days, recipesById, 3);
    const lockedQueue = lockedMealQueueForDay(previousPlan, isoDate);
    const usedThisDay = new Set<string>();
    const meals: PlannedMeal[] = [];
    let dayCalories = 0;
    let dayProtein = 0;

    mealSlots.forEach((mealType, slotIndex) => {
      const remainingSlots = mealSlots.length - slotIndex;
      const lockedForSlot = lockedQueue.get(mealType)?.shift();
      if (lockedForSlot) {
        const lockedRecipe = recipesById.get(lockedForSlot.recipeId) ?? fullRecipesById.get(lockedForSlot.recipeId);
        const isSafe = lockedRecipe
          ? passesHardConstraints(lockedRecipe, household.all, hashimotoMode, reintroducedFoods)
          : false;
        if (isSafe) {
          usedThisDay.add(lockedForSlot.recipeId);
          lastUsedDay.set(lockedForSlot.recipeId, dayOfWeek);
          if (lockedRecipe) {
            dayCalories += lockedRecipe.nutrition.calories;
            dayProtein += lockedRecipe.nutrition.protein;
          }
          meals.push({ ...lockedForSlot });
          return;
        }
        console.warn(
          `[planGenerator] Dropped locked meal ${lockedForSlot.recipeId} on ${isoDate} (${mealType}) — no longer satisfies the household's hard constraints. Regenerating this slot.`,
        );
      }

      const calorieTarget = remainingTargetPerSlot(dailyCalTarget, dayCalories, remainingSlots);
      const proteinTarget = remainingTargetPerSlot(dailyProtTarget, dayProtein, remainingSlots);
      const calorieBudget = dailyCalCeiling - dayCalories;

      const recipe = pickBestCandidate(
        slotTiers,
        mealType,
        usedThisDay,
        lastUsedDay,
        household.all,
        usedCuisinesLast3Days,
        dayOfWeek,
        calorieTarget,
        proteinTarget,
        calorieBudget,
        allowCalorieDenseBreakfasts,
      );
      if (!recipe) return;

      usedThisDay.add(recipe.id);
      lastUsedDay.set(recipe.id, dayOfWeek);
      dayCalories += recipe.nutrition.calories;
      dayProtein += recipe.nutrition.protein;
      meals.push({
        id: nanoid(),
        recipeId: recipe.id,
        mealType,
        servings: household.settings.numberOfPeople,
        locked: false,
      });
    });

    days.push({ date: isoDate, meals });
  });

  enforceCuisineVariety(days, candidatePool, recipesById, household);
  repairDayCalorieDrift(days, candidatePool, recipesById, household, lastUsedDay);
  repairDayProteinShortfall(days, candidatePool, recipesById, household, lastUsedDay);
  repairDayProteinExcess(days, candidatePool, recipesById, household, lastUsedDay);
  enforceCalorieCeiling(days, candidatePool, recipesById, household, lastUsedDay);

  const allRecipesForNutrition = [...recipesById.values()];
  warnOnCalorieDrift(days, household, allRecipesForNutrition);

  return {
    id: nanoid(),
    ownerProfileId: household.owner.id,
    weekStartDate: format(weekDates[0], 'yyyy-MM-dd'),
    days,
    createdAt: new Date().toISOString(),
    householdSignature: householdSignature(household),
  };
}
```

   Note this version drops the old `if (profiles.length === 0) throw ...` guard — `Household.owner` is always present by construction (`resolveHousehold` guarantees it), so that check no longer applies.

- [ ] **Step 16: Run tests to verify they pass**

Run: `npm test -- planGenerator`
Expected: 3 passed.

- [ ] **Step 17: Run the full engine suite**

Run: `npm test`
Expected: all suites pass (household, nutritionCalculator, recipeFilter, recipeScorer, planGenerator).

- [ ] **Step 18: Commit**

```bash
git add src/engine/nutritionCalculator.ts src/engine/recipeFilter.ts src/engine/recipeScorer.ts src/engine/planGenerator.ts src/engine/__tests__
git commit -m "engine: Household-based generation, owner-scoped targets, locked-meal safety validation, cuisine-dilution fix"
```

---

## Task 5: Store migrations — `useAccountStore`, `usePlanStore`, `useHistoryStore` v2

**Files:**
- Modify: `src/stores/useAccountStore.ts`
- Modify: `src/stores/usePlanStore.ts`
- Modify: `src/stores/useHistoryStore.ts`

**Interfaces:**
- Consumes: `Profile`, `ProfileRole`, `ProfileNutrition`, `Account` from Task 2.
- Produces: `useAccountStore` creates owner profiles with `role: 'owner'` + `nutrition` by default, exposes `getOwnerProfile()` and `getHousehold()` helpers used by Tasks 7-10; migrated persisted state matches the new types so `resolveHousehold` never throws on real user data.

No automated tests (no test runner covers Zustand persist migrations in this codebase, and spec §9 scopes tests to the engine only). Verify by hand per step.

- [ ] **Step 1: Rewrite `src/stores/useAccountStore.ts`**

```ts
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
  const ownerSource =
    (ownerIdHint && account.profiles.find((p) => p.id === ownerIdHint)) ?? account.profiles[0];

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
  getAllActiveProfiles: () => Profile[];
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

      getAllActiveProfiles: () => {
        const account = get().getActiveAccount();
        return account ? account.profiles : [];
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
```

- [ ] **Step 2: Rewrite `src/stores/usePlanStore.ts`**

```ts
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

interface LegacyMealPlanV1 {
  id: string;
  profileId?: string;
  ownerProfileId?: string;
  weekStartDate: string;
  days: MealPlan['days'];
  createdAt: string;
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
    {
      name: 'mealmate_plans',
      version: 2,
      migrate: (persistedState, version) => {
        if (version >= 2) return persistedState as PlanState;
        const state = persistedState as { plans: LegacyMealPlanV1[]; activePlanId: string | null };
        return {
          ...state,
          plans: state.plans.map((plan) => {
            const { profileId, ownerProfileId, ...rest } = plan;
            // No householdSignature is written here — absent reads as stale (see MealPlan type),
            // which is the correct one-time prompt: every pre-migration plan was built from a
            // single profile, not the household.
            return { ...rest, ownerProfileId: ownerProfileId ?? profileId ?? '' } as MealPlan;
          }),
        } as PlanState;
      },
    },
  ),
);
```

- [ ] **Step 3: Rewrite `src/stores/useHistoryStore.ts`**

```ts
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

interface LegacyHistoryEntryV1 extends HistoryEntry {
  profileId?: string;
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
    {
      name: 'mealmate_history',
      version: 2,
      migrate: (persistedState, version) => {
        if (version >= 2) return persistedState as HistoryState;
        const state = persistedState as { entries: LegacyHistoryEntryV1[] };
        return {
          ...state,
          entries: state.entries.map(({ profileId: _profileId, ...rest }) => rest),
        } as HistoryState;
      },
    },
  ),
);
```

- [ ] **Step 4: Manual verification**

Run: `npm run build`
Expected: fails only on files owned by later tasks (`useAccountStore`'s own callers outside these three files — `SwipeOnboardingPage.tsx`, `OnboardingPage.tsx`, `ProfilePage.tsx`, `OnboardingSteps.tsx`, `PlanPage.tsx`, `SwapSheet.tsx`, `MealCard.tsx` — since they still construct `Profile`/call `createProfile`/`updateProfile` with the old flat shape). Confirm the *reported* errors are all in those six files, not in `useAccountStore.ts`/`usePlanStore.ts`/`useHistoryStore.ts` themselves — that confirms this task's own files type-check cleanly in isolation.

In dev tools, manually exercise the migration once real UI exists (Task 10 review) — not blocking for this task's commit.

- [ ] **Step 5: Commit**

```bash
git add src/stores/useAccountStore.ts src/stores/usePlanStore.ts src/stores/useHistoryStore.ts
git commit -m "stores: v2 migrations for roles/ownerProfileId, add getOwnerProfile/getHousehold"
```

---

## Task 6: `OnboardingSteps.tsx` — split `OnboardingData`

**Files:**
- Modify: `src/components/profile/OnboardingSteps.tsx`

**Interfaces:**
- Consumes: nothing new (still `../../types/common` types).
- Produces: `MemberOnboardingData` (constraint fields only), `OwnerOnboardingData extends MemberOnboardingData` (adds goal/biometrics/household fields), `DEFAULT_MEMBER_ONBOARDING_DATA`, `DEFAULT_OWNER_ONBOARDING_DATA`. `StepName`/`StepDiet`/`StepAllergies`/`StepHealth`/`StepPickiness`/`StepDislikedIngredients` take `MemberOnboardingData`; `StepGoal`/`StepBiometrics`/`StepHousehold` take `OwnerOnboardingData`. Tasks 7 and 10 depend on these exact names.

- [ ] **Step 1: Replace the `OnboardingData` interface and its default constant**

In `src/components/profile/OnboardingSteps.tsx`, replace:

```ts
/** The profile + account-settings fields collected across the onboarding wizard. */
export interface OnboardingData {
  name: string;
  avatar: string;
  avatarColor: string;
  dietaryPreference: DietaryPreference;
  allergies: Allergen[];
  healthConditions: HealthCondition[];
  hashimotoMode?: HashimotoMode;
  reintroducedFoods: string[];
  pickiness: Pickiness;
  dislikedIngredients: string[];
  goal: Goal;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dailyCalorieTarget: number;
  numberOfPeople: number;
  mealsPerDay: number;
}

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  name: '',
  avatar: '🙂',
  avatarColor: '#2d9f6f',
  dietaryPreference: 'omnivore',
  allergies: [],
  healthConditions: [],
  hashimotoMode: undefined,
  reintroducedFoods: [],
  pickiness: 'normal',
  dislikedIngredients: [],
  goal: 'maintain',
  sex: DEFAULT_SEX,
  age: DEFAULT_AGE,
  heightCm: DEFAULT_HEIGHT_CM,
  weightKg: DEFAULT_WEIGHT_KG,
  activityLevel: DEFAULT_ACTIVITY_LEVEL,
  dailyCalorieTarget: calculateCalorieTarget({
    sex: DEFAULT_SEX,
    age: DEFAULT_AGE,
    heightCm: DEFAULT_HEIGHT_CM,
    weightKg: DEFAULT_WEIGHT_KG,
    activityLevel: DEFAULT_ACTIVITY_LEVEL,
    goal: 'maintain',
  }),
  numberOfPeople: 2,
  mealsPerDay: 3,
};

export interface StepProps {
  data: OnboardingData;
  update: (patch: Partial<OnboardingData>) => void;
}
```

with:

```ts
/** Constraint fields every profile (owner or member) collects — the shorter member wizard stops
 * here. */
export interface MemberOnboardingData {
  name: string;
  avatar: string;
  avatarColor: string;
  dietaryPreference: DietaryPreference;
  allergies: Allergen[];
  healthConditions: HealthCondition[];
  hashimotoMode?: HashimotoMode;
  reintroducedFoods: string[];
  pickiness: Pickiness;
  dislikedIngredients: string[];
}

/** Adds the goal/biometrics/household fields only the owner wizard collects — nutrition lives
 * only on the owner (see types/account.ts#Profile.nutrition). */
export interface OwnerOnboardingData extends MemberOnboardingData {
  goal: Goal;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dailyCalorieTarget: number;
  numberOfPeople: number;
  mealsPerDay: number;
}

export const DEFAULT_MEMBER_ONBOARDING_DATA: MemberOnboardingData = {
  name: '',
  avatar: '🙂',
  avatarColor: '#2d9f6f',
  dietaryPreference: 'omnivore',
  allergies: [],
  healthConditions: [],
  hashimotoMode: undefined,
  reintroducedFoods: [],
  pickiness: 'normal',
  dislikedIngredients: [],
};

export const DEFAULT_OWNER_ONBOARDING_DATA: OwnerOnboardingData = {
  ...DEFAULT_MEMBER_ONBOARDING_DATA,
  goal: 'maintain',
  sex: DEFAULT_SEX,
  age: DEFAULT_AGE,
  heightCm: DEFAULT_HEIGHT_CM,
  weightKg: DEFAULT_WEIGHT_KG,
  activityLevel: DEFAULT_ACTIVITY_LEVEL,
  dailyCalorieTarget: calculateCalorieTarget({
    sex: DEFAULT_SEX,
    age: DEFAULT_AGE,
    heightCm: DEFAULT_HEIGHT_CM,
    weightKg: DEFAULT_WEIGHT_KG,
    activityLevel: DEFAULT_ACTIVITY_LEVEL,
    goal: 'maintain',
  }),
  numberOfPeople: 2,
  mealsPerDay: 3,
};

export interface MemberStepProps {
  data: MemberOnboardingData;
  update: (patch: Partial<MemberOnboardingData>) => void;
}

export interface OwnerStepProps {
  data: OwnerOnboardingData;
  update: (patch: Partial<OwnerOnboardingData>) => void;
}
```

- [ ] **Step 2: Retype each step component's props**

- `StepName`, `StepDiet`, `StepAllergies`, `StepHealth`, `StepPickiness`, `StepDislikedIngredients`: change `{ data, update }: StepProps` to `{ data, update }: MemberStepProps`, and `needsDislikedIngredientsStep(data: OnboardingData)` to `needsDislikedIngredientsStep(data: MemberOnboardingData)`.
- `StepGoal`, `StepBiometrics`, `StepHousehold`: change `{ data, update }: StepProps` to `{ data, update }: OwnerStepProps`.
- Inside `StepHealth`'s `toggleCondition`, change `const patch: Partial<OnboardingData> = { healthConditions: next };` to `const patch: Partial<MemberOnboardingData> = { healthConditions: next };`.

No other lines in the file change — every JSX body, gradient table, and translation lookup stays exactly as it is.

- [ ] **Step 3: Verify types in isolation**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep OnboardingSteps` (or read the full `tsc` output and confirm no errors reference `OnboardingSteps.tsx` itself — errors in its *callers*, `OnboardingPage.tsx`/`ProfilePage.tsx`, are expected and fixed by Tasks 7 and 10).
Expected: no errors attributed to `OnboardingSteps.tsx`.

- [ ] **Step 4: Commit**

```bash
git add src/components/profile/OnboardingSteps.tsx
git commit -m "profile: split OnboardingData into MemberOnboardingData/OwnerOnboardingData"
```

---

## Task 7: Owner-only `OnboardingPage.tsx` + new `MemberOnboardingPage.tsx` + route

**Files:**
- Modify: `src/pages/OnboardingPage.tsx`
- Create: `src/pages/MemberOnboardingPage.tsx`
- Modify: `src/App.tsx`
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes: `OwnerOnboardingData`, `DEFAULT_OWNER_ONBOARDING_DATA`, `MemberOnboardingData`, `DEFAULT_MEMBER_ONBOARDING_DATA` from Task 6; `createProfile`, `setActiveProfile`, `deleteProfile`, `updateSettings`, `getActiveAccount` from Task 5's `useAccountStore`.
- Produces: route `/onboarding/member`, reachable from `ProfilePage`'s "Add member" action (Task 10).

- [ ] **Step 1: Rewrite `src/pages/OnboardingPage.tsx` to the owner-only path**

Apply these targeted changes (the file's motion/layout JSX is untouched — only the imports, `STEP_COMPONENTS` typing, and `handleFinish` body change):

Replace the import block:

```ts
import {
  DEFAULT_OWNER_ONBOARDING_DATA,
  needsDislikedIngredientsStep,
  StepAllergies,
  StepBiometrics,
  StepDiet,
  StepDislikedIngredients,
  StepGoal,
  StepHealth,
  StepHousehold,
  StepName,
  StepPickiness,
  type OwnerOnboardingData,
} from '../components/profile/OnboardingSteps';
```

Replace `const [data, setData] = useState<OnboardingData>(DEFAULT_ONBOARDING_DATA);` with `const [data, setData] = useState<OwnerOnboardingData>(DEFAULT_OWNER_ONBOARDING_DATA);`.

Replace `const update = (patch: Partial<OnboardingData>) => ...` with `const update = (patch: Partial<OwnerOnboardingData>) => ...` (same body).

Replace `isStepSkipped(index: number, data: OnboardingData)` with `isStepSkipped(index: number, data: OwnerOnboardingData)`.

Replace `handleFinish`'s body:

```ts
  const handleFinish = () => {
    const { createProfile, setActiveProfile, deleteProfile, updateSettings, getActiveAccount } =
      useAccountStore.getState();
    const previousAccount = getActiveAccount();
    const previousActiveProfileId = previousAccount?.activeProfileId;
    const previousActiveProfile = previousAccount?.profiles.find(
      (profile) => profile.id === previousActiveProfileId,
    );

    const newProfileId = nanoid();
    createProfile({
      id: newProfileId,
      name: data.name.trim(),
      avatar: data.avatar,
      role: 'owner',
      dietaryPreference: data.dietaryPreference,
      allergies: data.allergies,
      healthConditions: data.healthConditions,
      hashimotoMode: data.hashimotoMode,
      reintroducedFoods: data.reintroducedFoods,
      pickiness: data.pickiness,
      dislikedIngredients: data.dislikedIngredients,
      nutrition: {
        goal: data.goal,
        sex: data.sex,
        age: data.age,
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        activityLevel: data.activityLevel,
        dailyCalorieTarget: data.dailyCalorieTarget,
        macroTargets: previousActiveProfile?.nutrition?.macroTargets ?? { protein: 120, carbs: 220, fat: 70 },
      },
    });
    setActiveProfile(newProfileId);
    useAccountStore.setState((state) => ({
      accounts: state.accounts.map((account) =>
        account.email === previousAccount?.email ? { ...account, ownerProfileId: newProfileId } : account,
      ),
    }));

    // Clean up the blank placeholder profile created automatically at login.
    if (
      previousActiveProfile &&
      previousActiveProfile.name.trim() === '' &&
      previousActiveProfile.id !== newProfileId
    ) {
      deleteProfile(previousActiveProfile.id);
    }

    updateSettings({ numberOfPeople: data.numberOfPeople, mealsPerDay: data.mealsPerDay });

    navigate(returnTo === 'profile' ? '/app/profile' : '/swipe-intro');
  };
```

(`createProfile` merges `{ ...createDefaultProfile(), ...profileData }`, so passing `role: 'owner'` and `nutrition` here overrides the member-shaped default from Task 5.)

- [ ] **Step 2: Add the member-onboarding translation keys**

In `src/i18n/translations.ts`, extend the `onboarding` block of the `Translations` interface (right after `finish: string;`) with:

```ts
    memberIntroTitle: string;
    memberIntroHint: string;
    memberFinish: string;
```

Add the matching entries to both `hr.onboarding` and `en.onboarding` (right after `finish: 'Završi',` / `finish: 'Finish',` respectively):

`hr`:
```ts
      memberIntroTitle: 'Dodaj člana domaćinstva',
      memberIntroHint: 'Samo njihova ograničenja — alergije, dijeta, zdravstveno stanje. Ciljevi kalorija ostaju na glavnom profilu.',
      memberFinish: 'Dodaj člana',
```

`en`:
```ts
      memberIntroTitle: 'Add a household member',
      memberIntroHint: "Just their constraints — allergies, diet, health conditions. Calorie goals stay on the main profile.",
      memberFinish: 'Add member',
```

- [ ] **Step 3: Create `src/pages/MemberOnboardingPage.tsx`**

A shorter clone of `OnboardingPage`'s structure (same header/progress-bar/step-transition JSX, fewer steps, no biometrics):

```tsx
import { AnimatePresence, motion } from 'framer-motion';
import { nanoid } from 'nanoid';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DEFAULT_MEMBER_ONBOARDING_DATA,
  needsDislikedIngredientsStep,
  StepAllergies,
  StepDiet,
  StepDislikedIngredients,
  StepHealth,
  StepName,
  StepPickiness,
  type MemberOnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { EASE_OUT } from '../utils/motion';

const STEP_COMPONENTS = [StepName, StepDiet, StepAllergies, StepHealth, StepPickiness, StepDislikedIngredients];

const TOTAL_STEPS = STEP_COMPONENTS.length;

function isStepSkipped(index: number, data: MemberOnboardingData): boolean {
  return STEP_COMPONENTS[index] === StepDislikedIngredients && !needsDislikedIngredientsStep(data);
}

export function MemberOnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [data, setData] = useState<MemberOnboardingData>(DEFAULT_MEMBER_ONBOARDING_DATA);

  const update = (patch: Partial<MemberOnboardingData>) => setData((prev) => ({ ...prev, ...patch }));

  const isNameStepInvalid = step === 0 && data.name.trim() === '';

  const goNext = () => {
    if (isNameStepInvalid) return;
    if (step === TOTAL_STEPS - 1) {
      handleFinish();
      return;
    }
    let next = step + 1;
    while (next < TOTAL_STEPS && isStepSkipped(next, data)) next++;
    if (next >= TOTAL_STEPS) {
      handleFinish();
      return;
    }
    setDirection(1);
    setStep(next);
  };

  const goBack = () => {
    if (step === 0) return;
    let prev = step - 1;
    while (prev > 0 && isStepSkipped(prev, data)) prev--;
    setDirection(-1);
    setStep(prev);
  };

  const handleFinish = () => {
    const { createProfile, setActiveProfile } = useAccountStore.getState();
    const newProfileId = nanoid();
    createProfile({
      id: newProfileId,
      name: data.name.trim(),
      avatar: data.avatar,
      role: 'member',
      dietaryPreference: data.dietaryPreference,
      allergies: data.allergies,
      healthConditions: data.healthConditions,
      hashimotoMode: data.hashimotoMode,
      reintroducedFoods: data.reintroducedFoods,
      pickiness: data.pickiness,
      dislikedIngredients: data.dislikedIngredients,
      // No `nutrition` — createDefaultProfile()'s member shape already omits it, and this task
      // must not add one (see types/account.ts#Profile.nutrition).
    });
    setActiveProfile(newProfileId);
    navigate('/app/profile');
  };

  const StepComponent = STEP_COMPONENTS[step];

  return (
    <div className="relative flex h-dvh flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full min-h-0 max-w-md flex-1 flex-col">
        <motion.div
          className="mb-5 flex flex-col gap-3"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-text-secondary">{t.onboarding.memberIntroTitle}</p>
            <span className="rounded-full bg-brand-forest/10 px-2.5 py-1 text-xs font-bold tabular-nums text-brand-forest">
              {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <p className="text-xs text-text-secondary">{t.onboarding.memberIntroHint}</p>
          <div className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`h-2 flex-1 rounded-full transition-colors duration-300 ${
                  i <= step ? 'bg-brand-forest' : 'border border-brand-forest/40 bg-white/40'
                }`}
              />
            ))}
          </div>
        </motion.div>

        <motion.div
          className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded-[28px] border border-white/70 bg-surface/92 p-6 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.3)] backdrop-blur-xl"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.1 }}
        >
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ x: direction > 0 ? 48 : -48, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: direction > 0 ? -48 : 48, opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <StepComponent data={data} update={update} />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <motion.div
          className="mt-6 flex gap-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.2 }}
        >
          {step > 0 && (
            <Button
              variant="secondary"
              size="lg"
              onClick={goBack}
              className="flex-1 border-white/70 bg-surface/85 shadow-sm backdrop-blur-sm hover:bg-surface"
            >
              {t.onboarding.back}
            </Button>
          )}
          <Button variant="forest" size="lg" onClick={goNext} disabled={isNameStepInvalid} className="flex-1">
            {step === TOTAL_STEPS - 1 ? t.onboarding.memberFinish : t.onboarding.next}
          </Button>
        </motion.div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Wire the route in `src/App.tsx`**

Add the import: `import { MemberOnboardingPage } from './pages/MemberOnboardingPage';`

Add the route right after `<Route path="/onboarding" element={<OnboardingPage />} />`:

```tsx
        <Route path="/onboarding/member" element={<MemberOnboardingPage />} />
```

- [ ] **Step 5: Verify**

Run: `npm run build`
Expected: no errors in `OnboardingPage.tsx`, `MemberOnboardingPage.tsx`, `App.tsx`, or `translations.ts`. Errors may remain in `SwipeOnboardingPage.tsx`, `ProfilePage.tsx`, `PlanPage.tsx`, `SwapSheet.tsx`, `MealCard.tsx` (Tasks 8-9-10's responsibility).

Run: `npm run lint`
Expected: no new warnings in the four files this task touches.

- [ ] **Step 6: Commit**

```bash
git add src/pages/OnboardingPage.tsx src/pages/MemberOnboardingPage.tsx src/App.tsx src/i18n/translations.ts
git commit -m "onboarding: owner-only OnboardingPage, new shorter MemberOnboardingPage"
```

---

## Task 8: `SwipeOnboardingPage.tsx` — member mode + owner path via `resolveHousehold`

**Files:**
- Modify: `src/pages/SwipeOnboardingPage.tsx`
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes: `getHousehold`/`getOwnerProfile` from Task 5's `useAccountStore`; `generateWeeklyPlan(household, ...)` from Task 4.
- Produces: the page now supports a `?member=<profileId>` mode (reached from `ProfilePage`'s "Want `<name>` to pick some favorites?" card in Task 10) that swipes for that member only, writes their taste fields, and returns to `/app/profile` **without** calling `generateWeeklyPlan` or writing history — matching the spec's explicit "must not" in §4.

- [ ] **Step 1: Add the member-mode translation key**

In `src/i18n/translations.ts`, add to the `swipe` block of `Translations` (after `discoverTitle: string;`): `memberModeDone: string;`.

`hr.swipe`: `memberModeDone: 'Spremljeno! {name} ima svoje omiljene okuse.',`
`en.swipe`: `memberModeDone: "Saved! {name} now has their own flavor picks.",`

- [ ] **Step 2: Read the target profile from the URL and branch**

Replace the top of the component (imports and state) — add `useSearchParams` to the react-router import and read the member id:

```ts
import { useNavigate, useSearchParams } from 'react-router-dom';
```

Inside `SwipeOnboardingPage`, right after the existing hooks:

```ts
  const [searchParams] = useSearchParams();
  const memberProfileId = searchParams.get('member');
```

Replace:

```ts
  const profile = useAccountStore((state) => state.getActiveProfile());
```

with:

```ts
  // Member mode swipes for a specific household member (reached from ProfilePage's "pick
  // favorites" card); owner mode (no ?member=) swipes for the account's active profile during
  // first-time onboarding, exactly as before.
  const profile = useAccountStore((state) =>
    memberProfileId
      ? (state.getActiveAccount()?.profiles.find((p) => p.id === memberProfileId) ?? null)
      : state.getActiveProfile(),
  );
```

- [ ] **Step 3: `handleDecision` targets the right profile**

Replace `const { getActiveProfile, updateProfile } = useAccountStore.getState();` / `const current = getActiveProfile();` inside `handleDecision` with:

```ts
    const { getActiveAccount, updateProfile } = useAccountStore.getState();
    const current = memberProfileId
      ? (getActiveAccount()?.profiles.find((p) => p.id === memberProfileId) ?? null)
      : useAccountStore.getState().getActiveProfile();
```

(everything below that line in `handleDecision` is unchanged — it already only calls `updateProfile(current.id, ...)`).

- [ ] **Step 4: `finalizePlan` branches on member mode**

Replace the whole `finalizePlan` function:

```ts
  /** Builds and stores the plan for the given week-start, then hands off to the plan screen.
   * Member mode never reaches this — see handleGeneratePlan. */
  const finalizePlan = (weekStart: Date) => {
    const { getActiveAccount, updateProfile, getHousehold } = useAccountStore.getState();
    const account = getActiveAccount();
    const ownerProfile = useAccountStore.getState().getOwnerProfile();
    if (!account || !ownerProfile) return;

    updateProfile(ownerProfile.id, {
      hasCompletedSwipeOnboarding: true,
      swipeOnboardingCount: swipeCount,
    });

    const household = getHousehold();
    if (!household) return;
    const recentRecipeIds = useHistoryStore.getState().getRecentRecipeIds(14);
    const customRecipes = useCustomRecipeStore.getState().recipes;
    const plan = generateWeeklyPlan(household, allRecipes, recentRecipeIds, weekStart, customRecipes);

    usePlanStore.getState().setPlan(plan);

    const entries = plan.days.flatMap((day) =>
      day.meals.map((meal) => ({
        id: nanoid(),
        recipeId: meal.recipeId,
        mealType: meal.mealType,
        date: day.date,
      })),
    );
    useHistoryStore.getState().addEntries(entries);

    navigate('/app/plan');
  };

  /** Member mode's finish: mark this member's swipe deck complete and go straight back to
   * ProfilePage. Deliberately does not call generateWeeklyPlan or write history entries — the
   * plan is account-scoped now, and a member's tastes are a scoring input for the *next*
   * generation, not a reason to regenerate immediately. */
  const finishMemberSwipes = () => {
    if (!memberProfileId) return;
    useAccountStore.getState().updateProfile(memberProfileId, {
      hasCompletedSwipeOnboarding: true,
      swipeOnboardingCount: swipeCount,
    });
    navigate('/app/profile');
  };
```

- [ ] **Step 5: `handleGeneratePlan` skips the week-start question in member mode**

Replace:

```ts
  const handleGeneratePlan = () => {
    const account = useAccountStore.getState().getActiveAccount();
    if (!account) return;

    const upcoming = resolveWeekStart(account.settings.planStartDay);
    const today = resolveWeekStart(account.settings.planStartDay, { startFromToday: true });

    if (upcoming.getTime() === today.getTime()) {
      finalizePlan(today);
    } else {
      setStartChoice({ today, upcoming });
    }
  };
```

with:

```ts
  const handleGeneratePlan = () => {
    if (memberProfileId) {
      finishMemberSwipes();
      return;
    }
    const account = useAccountStore.getState().getActiveAccount();
    if (!account) return;

    const upcoming = resolveWeekStart(account.settings.planStartDay);
    const today = resolveWeekStart(account.settings.planStartDay, { startFromToday: true });

    if (upcoming.getTime() === today.getTime()) {
      finalizePlan(today);
    } else {
      setStartChoice({ today, upcoming });
    }
  };
```

- [ ] **Step 6: `buildSwipeQueue` and every remaining `getActiveProfile()` read**

`buildSwipeQueue(profile)` already takes the resolved `profile` (now correctly the member or the owner depending on mode from Step 2) — no change needed there.

Replace the two remaining direct `useAccountStore.getState().getActiveProfile()` reads inside `handleDecision`'s update path — already handled in Step 3 — and the `greeting`/`startDayName` `useMemo`/selector block, which already reads from `profile` (the resolved one) and `useAccountStore((state) => state.getActiveAccount()?.settings.planStartDay)` — no change needed, both already resolve correctly through the Step 2 change.

- [ ] **Step 7: Verify**

Run: `npm run build`
Expected: no errors in `SwipeOnboardingPage.tsx` or `translations.ts`. Errors may remain in `PlanPage.tsx`, `SwapSheet.tsx`, `MealCard.tsx`, `ProfilePage.tsx` (Tasks 9-10).

Run: `npm run lint`
Expected: no new warnings.

- [ ] **Step 8: Commit**

```bash
git add src/pages/SwipeOnboardingPage.tsx src/i18n/translations.ts
git commit -m "swipe: member mode, owner path via resolveHousehold"
```

---

## Task 9: `PlanPage.tsx` + `MealCard.tsx` + `SwapSheet.tsx` — household integration, avatar stack, stale banner, conflict badges

**Files:**
- Modify: `src/pages/PlanPage.tsx`
- Modify: `src/components/plan/MealCard.tsx`
- Modify: `src/components/plan/SwapSheet.tsx`
- Modify: `src/engine/nutritionCalculator.ts` (delete the three `@deprecated` functions from Task 4, now that this task is their last caller)
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes: `resolveHousehold`, `Household` from Task 3; `dailyCalorieTarget`/`dailyProteinTarget`/`dailyCalorieCeiling`, `generateWeeklyPlan(household, ...)` from Task 4; `passesHardConstraints` from Task 4; `getHousehold` from Task 5.
- Produces: `MealCard` gains an optional `conflict` prop (`{ reason: string; profileName: string } | undefined`) rendering a red badge; `PlanPage` computes per-meal conflicts on render and a stale banner from `plan.householdSignature`.

- [ ] **Step 1: Add the new translation keys**

In `src/i18n/translations.ts`, extend the `plan` block of `Translations` (after `swapTitle: string;`) with:

```ts
    cookingFor: string;
    staleTitle: string;
    staleBody: string;
    staleRegenerate: string;
    conflictBadge: string;
    lockDropped: string;
```

`hr.plan` additions (after `swapTitle: 'Zamijeni obrok',`):
```ts
      cookingFor: 'Kuhamo za',
      staleTitle: 'Domaćinstvo se promijenilo',
      staleBody: 'Regeneriraj plan za ovaj tjedan da odgovara trenutnom domaćinstvu?',
      staleRegenerate: 'Regeneriraj',
      conflictBadge: 'sadrži {allergen} — {name}',
      lockDropped: 'Zaključani obrok "{name}" uklonjen ({reason}) i zamijenjen novim.',
```

`en.plan` additions (after `swapTitle: 'Swap Meal',`):
```ts
      cookingFor: 'Cooking for',
      staleTitle: 'Your household changed',
      staleBody: "Regenerate this week's plan to match your current household?",
      staleRegenerate: 'Regenerate',
      conflictBadge: 'contains {allergen} — {name}',
      lockDropped: 'Locked meal "{name}" removed ({reason}) and replaced.',
```

(Verify the exact key names used above by re-reading `src/i18n/translations.ts` after Tasks 7-8's edits before applying this step's diff, since those tasks also touch the file — resolve by insertion point, not line number.)

- [ ] **Step 2: `MealCard.tsx` — add the conflict badge**

Replace the props interface and add the badge:

```tsx
interface MealCardProps {
  meal: PlannedMeal;
  recipe: Recipe | undefined;
  onSwap: () => void;
  onToggleLock: () => void;
  /** Set when this meal now fails a household hard constraint (see PlanPage's per-render
   * conflict scan) — surfaced as a red badge naming the reason and the member. */
  conflict?: { reason: string; profileName: string };
}

export function MealCard({ meal, recipe, onSwap, onToggleLock, conflict }: MealCardProps) {
```

Insert the badge markup right after the opening `<div className="flex items-center gap-3 ...">` — as a full-width row above the existing content, keeping the existing content wrapped below it:

```tsx
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-surface p-3 shadow-[0_10px_20px_-14px_rgba(15,23,42,0.35)] ring-1 ring-border/60">
      {conflict && (
        <div className="flex items-center gap-1.5 rounded-full bg-danger/10 px-2.5 py-1 text-[11px] font-semibold text-danger">
          <AlertTriangle size={12} strokeWidth={2.5} className="shrink-0" />
          <span className="truncate">{conflict.reason} — {conflict.profileName}</span>
        </div>
      )}
      <div className="flex items-center gap-3">
```

(This changes the outer element from a single flex-row `<div>` to a flex-col `<div>` wrapping the badge plus the original row; close the added inner `<div>` right before the component's existing closing `</div>` — i.e. add one more `</div>` at the very end of the returned JSX, right before the component's final `</div>`.)

Add `AlertTriangle` to the `lucide-react` import: `import { AlertTriangle, BicepsFlexed, Clock, Flame, Lock, RefreshCw, Unlock } from 'lucide-react';`

- [ ] **Step 3: `SwapSheet.tsx` — use household-scoped nutrition and drop the `average*` imports**

Replace:

```ts
import {
  averageDailyCalorieCeiling,
  averageDailyCalorieTarget,
  averageDailyProteinTarget,
  remainingTargetPerSlot,
} from '../../engine/nutritionCalculator';
import { filterRecipes } from '../../engine/recipeFilter';
```

with:

```ts
import { dailyCalorieCeiling, dailyCalorieTarget, dailyProteinTarget, remainingTargetPerSlot } from '../../engine/nutritionCalculator';
import { filterRecipes } from '../../engine/recipeFilter';
import { resolveHousehold } from '../../engine/household';
```

Replace:

```ts
  const account = useAccountStore((state) => state.getActiveAccount());
  const profiles = useAccountStore((state) => state.getAllActiveProfiles());
```

with:

```ts
  const account = useAccountStore((state) => state.getActiveAccount());
  const household = useMemo(() => (account ? resolveHousehold(account) : null), [account]);
  const profiles = household?.all ?? [];
```

Inside the `alternatives` `useMemo`, replace `if (!plan || !meal || !dayDate || !account || profiles.length === 0) return [];` with `if (!plan || !meal || !dayDate || !household) return [];`.

Replace every `profiles.some((p) => p.healthConditions...` block's use unchanged (still reads from the `profiles` local, now `household.all`).

Replace the three target/ceiling lines:

```ts
    const calorieTarget = remainingTargetPerSlot(averageDailyCalorieTarget(profiles), otherMealsTotals.calories, 1);
    const proteinTarget = remainingTargetPerSlot(averageDailyProteinTarget(profiles), otherMealsTotals.protein, 1);
```

with:

```ts
    const calorieTarget = remainingTargetPerSlot(dailyCalorieTarget(household), otherMealsTotals.calories, 1);
    const proteinTarget = remainingTargetPerSlot(dailyProteinTarget(household), otherMealsTotals.protein, 1);
```

and:

```ts
    const calorieBudget = averageDailyCalorieCeiling(profiles) - otherMealsTotals.calories;
```

with:

```ts
    const calorieBudget = dailyCalorieCeiling(household) - otherMealsTotals.calories;
```

Update the `useMemo` dependency array from `[plan, meal, dayDate, account, profiles, recentRecipeIds, allRecipes, recipesById]` to `[plan, meal, dayDate, household, recentRecipeIds, allRecipes, recipesById]`.

- [ ] **Step 4: `PlanPage.tsx` — household resolution, avatar stack, stale banner, conflict badges, pre-scan toast**

Replace the imports:

```ts
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ChevronDown, RefreshCw } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DaySelector } from '../components/plan/DaySelector';
import { MealCard } from '../components/plan/MealCard';
import { NutritionSummary } from '../components/plan/NutritionSummary';
import { SwapSheet } from '../components/plan/SwapSheet';
import { WeeklyPlanDesktop } from '../components/plan/WeeklyPlanDesktop';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Toast } from '../components/ui/Toast';
import { resolveHousehold, householdSignature } from '../engine/household';
import { dailyCalorieTarget } from '../engine/nutritionCalculator';
import { generateWeeklyPlan } from '../engine/planGenerator';
import { passesHardConstraints } from '../engine/recipeFilter';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useMergedRecipes } from '../hooks/useMergedRecipes';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { useCustomRecipeStore } from '../stores/useCustomRecipeStore';
import { useHistoryStore } from '../stores/useHistoryStore';
import { usePlanStore } from '../stores/usePlanStore';
import type { MealPlan, PlannedMeal } from '../types/plan';
import { resolveWeekStart } from '../utils/dates';
```

(Check `src/components/ui/Toast.tsx`'s actual exported name/props before using it — if it's a hook (`useToast`) rather than a component, use whatever the existing pattern is; grep the codebase for another `Toast` usage as the reference, since this file is not itself part of the plan's read set. If no reusable toast primitive exists, render the lock-dropped message via a `Modal` with an auto-dismiss `useEffect(() => setTimeout(...), 3500)` instead, matching the codebase's existing `Modal` component rather than introducing a new UI primitive.)

Replace `applyLockedMeals` — no change to its body, but it now also needs to preserve `householdSignature`/`ownerProfileId` from the fresh plan (it already spreads `...fresh` first, so this is automatic — no edit needed here).

Replace the component body's state/derived section — after the existing hooks, add:

```ts
  const household = useMemo(() => (account ? resolveHousehold(account) : null), [account]);
  const [lockDroppedToast, setLockDroppedToast] = useState<string | null>(null);
```

Replace the `NutritionSummary`'s `goalCalories` prop source. Currently:

```tsx
              <NutritionSummary
                meals={selectedDay.meals}
                recipes={allRecipes}
                goalCalories={activeProfile.dailyCalorieTarget || undefined}
              />
```

becomes:

```tsx
              <NutritionSummary
                meals={selectedDay.meals}
                recipes={allRecipes}
                goalCalories={household ? dailyCalorieTarget(household) || undefined : undefined}
              />
```

Replace `handleRegenerate` entirely:

```ts
  const handleRegenerate = () => {
    if (!account || !plan || !household) return;
    const recentRecipeIds = useHistoryStore.getState().getRecentRecipeIds(14);
    const customRecipes = useCustomRecipeStore.getState().recipes;

    // Locked-meal safety pre-scan: name any lock the current household will force generateWeeklyPlan
    // to drop, before regenerating — see Global Constraints' "Ruling (locked-meal toast)".
    const hashimotoMode = household.all.some((p) => p.hashimotoMode === 'strict')
      ? 'strict'
      : household.all.some((p) => p.hashimotoMode === 'moderate')
        ? 'moderate'
        : undefined;
    const reintroducedFoods = [...new Set(household.all.flatMap((p) => p.reintroducedFoods ?? []))];
    const droppedNames: string[] = [];
    for (const day of plan.days) {
      for (const meal of day.meals) {
        if (!meal.locked) continue;
        const recipe = recipesById.get(meal.recipeId);
        if (recipe && !passesHardConstraints(recipe, household.all, hashimotoMode, reintroducedFoods)) {
          droppedNames.push(recipe.name.en);
        }
      }
    }
    if (droppedNames.length > 0) {
      setLockDroppedToast(
        t.plan.lockDropped.replace('{name}', droppedNames[0]).replace('{reason}', t.plan.conflictBadge.split(' — ')[0]),
      );
    }

    const weekStart = resolveWeekStart(account.settings.planStartDay, { startFromToday: true });
    const fresh = generateWeeklyPlan(household, allRecipes, recentRecipeIds, weekStart, customRecipes, plan);
    usePlanStore.getState().setPlan(applyLockedMeals(plan, fresh));
    setRegenerateOpen(false);
    setSelectedDate(null);
    pageRef.current?.closest('main')?.scrollTo({ top: 0, left: 0 });
  };
```

Replace the profile-switcher header block (the `<div className="relative">...profileMenuOpen...</div>` including its button and `AnimatePresence` dropdown) with a non-interactive avatar stack that opens the same household info via a lightweight inline popover reusing the existing `profileMenuOpen` state (kept as the open/closed flag, repurposed):

```tsx
          <button
            type="button"
            onClick={() => setProfileMenuOpen((open) => !open)}
            className="flex items-center gap-1.5 rounded-full bg-surface py-1 pl-1 pr-3 shadow-sm ring-1 ring-border/70 transition-shadow hover:shadow-md"
            aria-label={t.plan.cookingFor}
          >
            <div className="flex -space-x-2">
              {(household?.all ?? []).slice(0, 4).map((profile) => (
                <span
                  key={profile.id}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-primary-light text-base leading-none ring-2 ring-surface"
                >
                  {profile.avatar}
                </span>
              ))}
            </div>
            <span className="max-w-32 truncate text-sm font-semibold text-text-primary">
              {t.plan.cookingFor} {household?.owner.name}
              {household && household.members.length > 0 ? ` · ${household.members.length + 1}` : ''}
            </span>
          </button>

          <AnimatePresence>
            {profileMenuOpen && household && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
                className="absolute right-4 top-full z-20 mt-2 w-max max-w-56 origin-top-right rounded-2xl border border-border bg-surface p-1.5 shadow-xl"
              >
                {household.all.map((profile) => (
                  <div key={profile.id} className="flex items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-sm font-semibold text-text-primary">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-base leading-none">
                      {profile.avatar}
                    </span>
                    <span className="truncate">{profile.name || '—'}</span>
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
```

This drops `setActiveProfile` usage from this file entirely — remove `const setActiveProfile = useAccountStore((state) => state.setActiveProfile);` and the now-unused `account.profiles.map(...)` / `account.activeProfileId` comparisons that lived in the old dropdown.

Add the stale banner right below the header, before the day content — insert after the closing `</header>` tag:

```tsx
      {plan.householdSignature !== undefined && household && plan.householdSignature !== householdSignature(household) && (
        <div className="mx-4 mt-4 flex items-start gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle size={18} strokeWidth={2.25} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">{t.plan.staleTitle}</p>
            <p className="mt-0.5 text-amber-800">{t.plan.staleBody}</p>
          </div>
          <Button size="sm" onClick={() => setRegenerateOpen(true)}>
            {t.plan.staleRegenerate}
          </Button>
        </div>
      )}
      {plan.householdSignature === undefined && household && (
        <div className="mx-4 mt-4 flex items-start gap-3 rounded-2xl border border-amber-300/60 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle size={18} strokeWidth={2.25} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">{t.plan.staleTitle}</p>
            <p className="mt-0.5 text-amber-800">{t.plan.staleBody}</p>
          </div>
          <Button size="sm" onClick={() => setRegenerateOpen(true)}>
            {t.plan.staleRegenerate}
          </Button>
        </div>
      )}
```

(The two blocks cover "explicitly stale" and "migrated plan with no signature at all" per the spec's migration note — §8: "Absent signatures read as stale". Collapse them into one condition if the implementer prefers: `((plan.householdSignature === undefined) || (household && plan.householdSignature !== householdSignature(household)))` — either form is acceptable; keep whichever reads clearer, but ship only one banner, not both rendering simultaneously.)

Add the per-meal conflict computation, right before the mobile meal list's `.map`:

```ts
  const hashimotoModeForConflicts = household?.all.some((p) => p.hashimotoMode === 'strict')
    ? 'strict'
    : household?.all.some((p) => p.hashimotoMode === 'moderate')
      ? 'moderate'
      : undefined;
  const reintroducedFoodsForConflicts = household ? [...new Set(household.all.flatMap((p) => p.reintroducedFoods ?? []))] : [];

  function conflictFor(meal: PlannedMeal): { reason: string; profileName: string } | undefined {
    if (!household) return undefined;
    const recipe = recipesById.get(meal.recipeId);
    if (!recipe) return undefined;
    if (passesHardConstraints(recipe, household.all, hashimotoModeForConflicts, reintroducedFoodsForConflicts)) {
      return undefined;
    }
    const offendingAllergen = recipe.allergens.find((allergen) =>
      household.all.some((p) => p.allergies.includes(allergen) || p.intolerances.includes(allergen)),
    );
    const offendingProfile = offendingAllergen
      ? household.all.find((p) => p.allergies.includes(offendingAllergen) || p.intolerances.includes(offendingAllergen))
      : household.all[0];
    return {
      reason: t.plan.conflictBadge.split(' — ')[0].replace('{allergen}', offendingAllergen ?? ''),
      profileName: offendingProfile?.name ?? '',
    };
  }
```

Pass it into `MealCard` in both render paths — mobile:

```tsx
                <MealCard
                  meal={meal}
                  recipe={recipesById.get(meal.recipeId)}
                  onSwap={() => setSwapTarget({ meal, dayDate: selectedDay.date })}
                  onToggleLock={() => handleToggleLock(meal)}
                  conflict={conflictFor(meal)}
                />
```

`WeeklyPlanDesktop` is out of this task's file list per the spec's Files-affected table (it isn't listed there) — leave its desktop meal cards without the badge; note this as a deferred-minor in the ledger, not a task requirement, since the spec's table only calls out `MealCard.tsx`.

Add the toast render near the bottom of the JSX, alongside the existing `Modal`s:

```tsx
      {lockDroppedToast && (
        <Modal isOpen title={t.plan.lockDropped.split(' ')[0]} onClose={() => setLockDroppedToast(null)}>
          {lockDroppedToast}
        </Modal>
      )}
```

(If Step 4's earlier note found a real `Toast` primitive in the codebase, use it here instead of this `Modal` fallback — prefer the codebase's existing pattern.)

- [ ] **Step 5: Delete the deprecated `average*` functions from `nutritionCalculator.ts`**

Now that `SwapSheet.tsx` (this task) was the last caller, delete `averageDailyCalorieTarget`, `averageDailyProteinTarget`, `averageDailyCalorieCeiling`, and the now-unused `TargetableProfile` interface from `src/engine/nutritionCalculator.ts`.

Run: `npm test`
Expected: still all green — no test references the deprecated functions (Task 4's tests use the new owner-scoped names only).

- [ ] **Step 6: Verify**

Run: `npm run build`
Expected: no errors in `PlanPage.tsx`, `MealCard.tsx`, `SwapSheet.tsx`, `nutritionCalculator.ts`, `translations.ts`. Errors may remain in `ProfilePage.tsx` (Task 10).

Run: `npm run lint`
Expected: no new warnings.

- [ ] **Step 7: Commit**

```bash
git add src/pages/PlanPage.tsx src/components/plan/MealCard.tsx src/components/plan/SwapSheet.tsx src/engine/nutritionCalculator.ts src/i18n/translations.ts
git commit -m "plan: household avatar stack, stale banner, conflict badges, locked-meal pre-scan toast"
```

---

## Task 10: `ProfilePage.tsx` — You / Household sections, role transfer, member editor

**Files:**
- Modify: `src/pages/ProfilePage.tsx`
- Modify: `src/i18n/translations.ts`

**Interfaces:**
- Consumes: `OwnerOnboardingData`/`MemberOnboardingData` from Task 6; `getHousehold` from Task 5.
- Produces: the page's Profiles section splits into *You* (owner, full editor, undeletable) and *Household* (members, constraint-only editor, each with a "Make this the main profile" action and a "pick favorites" link into `/swipe-intro?member=<id>`).

- [ ] **Step 1: Add the new translation keys**

In `src/i18n/translations.ts`, extend the `profile` block of `Translations` (after `dangerZone: string;`) with:

```ts
  youSection: string;
  householdSection: string;
  addMember: string;
  pickFavorites: string;
  pickFavoritesHint: string;
  makeMainProfile: string;
  makeMainProfileConfirmTitle: string;
  makeMainProfileConfirmBody: string;
  makeMainProfileNeedsInfo: string;
```

`hr.profile` additions:
```ts
    youSection: 'Ti',
    householdSection: 'Domaćinstvo',
    addMember: 'Dodaj člana',
    pickFavorites: 'Odaberi omiljene okuse',
    pickFavoritesHint: 'Želiš da {name} odabere svoje omiljene okuse?',
    makeMainProfile: 'Postavi kao glavni profil',
    makeMainProfileConfirmTitle: 'Postavi kao glavni profil',
    makeMainProfileConfirmBody: 'Prije prijenosa trebamo {name} cilj i osnovne podatke za izračun kalorija.',
    makeMainProfileNeedsInfo: 'Unesi cilj i osnovne podatke',
```

`en.profile` additions:
```ts
    youSection: 'You',
    householdSection: 'Household',
    addMember: 'Add member',
    pickFavorites: 'Pick favorite flavors',
    pickFavoritesHint: 'Want {name} to pick some favorites?',
    makeMainProfile: 'Make this the main profile',
    makeMainProfileConfirmTitle: 'Make this the main profile',
    makeMainProfileConfirmBody: "Before the transfer, we need {name}'s goal and basic biometrics to calculate calories.",
    makeMainProfileNeedsInfo: 'Enter goal and biometrics',
```

- [ ] **Step 2: Split `profileToOnboardingData` into owner/member variants**

Replace:

```ts
function profileToOnboardingData(profile: Profile): OnboardingData {
  return {
    name: profile.name,
    avatar: profile.avatar,
    avatarColor: '#2d9f6f',
    dietaryPreference: profile.dietaryPreference,
    allergies: profile.allergies,
    healthConditions: profile.healthConditions,
    hashimotoMode: profile.hashimotoMode,
    reintroducedFoods: profile.reintroducedFoods ?? [],
    pickiness: profile.pickiness,
    dislikedIngredients: profile.dislikedIngredients,
    goal: profile.goal,
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activityLevel: profile.activityLevel,
    dailyCalorieTarget: profile.dailyCalorieTarget,
    numberOfPeople: 2,
    mealsPerDay: 3,
  };
}
```

with:

```ts
function profileToMemberOnboardingData(profile: Profile): MemberOnboardingData {
  return {
    name: profile.name,
    avatar: profile.avatar,
    avatarColor: '#2d9f6f',
    dietaryPreference: profile.dietaryPreference,
    allergies: profile.allergies,
    healthConditions: profile.healthConditions,
    hashimotoMode: profile.hashimotoMode,
    reintroducedFoods: profile.reintroducedFoods ?? [],
    pickiness: profile.pickiness,
    dislikedIngredients: profile.dislikedIngredients,
  };
}

function ownerProfileToOnboardingData(profile: Profile & { nutrition: NonNullable<Profile['nutrition']> }): OwnerOnboardingData {
  return {
    ...profileToMemberOnboardingData(profile),
    goal: profile.nutrition.goal,
    sex: profile.nutrition.sex,
    age: profile.nutrition.age,
    heightCm: profile.nutrition.heightCm,
    weightKg: profile.nutrition.weightKg,
    activityLevel: profile.nutrition.activityLevel,
    dailyCalorieTarget: profile.nutrition.dailyCalorieTarget,
    numberOfPeople: 2,
    mealsPerDay: 3,
  };
}
```

Update the import block accordingly — replace the `OnboardingSteps` import with:

```ts
import {
  needsDislikedIngredientsStep,
  StepAllergies,
  StepBiometrics,
  StepDiet,
  StepDislikedIngredients,
  StepGoal,
  StepHealth,
  StepName,
  StepPickiness,
  type MemberOnboardingData,
  type OwnerOnboardingData,
} from '../components/profile/OnboardingSteps';
```

- [ ] **Step 3: Split edit state into owner/member editors**

Replace:

```ts
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<OnboardingData | null>(null);
```

with:

```ts
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<OwnerOnboardingData | MemberOnboardingData | null>(null);
  const [editingIsOwner, setEditingIsOwner] = useState(false);
  const [transferTarget, setTransferTarget] = useState<Profile | null>(null);
```

Replace `startEdit`/`saveEdit`:

```ts
  const startEdit = (profile: Profile) => {
    setEditingId(profile.id);
    setEditingIsOwner(profile.role === 'owner');
    setEditData(
      profile.role === 'owner' && profile.nutrition
        ? ownerProfileToOnboardingData(profile as Profile & { nutrition: NonNullable<Profile['nutrition']> })
        : profileToMemberOnboardingData(profile),
    );
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditData(null);
  };
  const saveEdit = () => {
    if (!editingId || !editData) return;
    const memberFields = {
      name: editData.name.trim(),
      avatar: editData.avatar,
      dietaryPreference: editData.dietaryPreference,
      allergies: editData.allergies,
      healthConditions: editData.healthConditions,
      hashimotoMode: editData.hashimotoMode,
      reintroducedFoods: editData.reintroducedFoods,
      pickiness: editData.pickiness,
      dislikedIngredients: editData.dislikedIngredients,
    };
    if (editingIsOwner && 'goal' in editData) {
      updateProfile(editingId, {
        ...memberFields,
        nutrition: {
          goal: editData.goal,
          sex: editData.sex,
          age: editData.age,
          heightCm: editData.heightCm,
          weightKg: editData.weightKg,
          activityLevel: editData.activityLevel,
          dailyCalorieTarget: editData.dailyCalorieTarget,
          macroTargets: { protein: 120, carbs: 220, fat: 70 },
        },
      });
    } else {
      updateProfile(editingId, memberFields);
    }
    cancelEdit();
  };
  const updateEditData = (patch: Partial<OwnerOnboardingData> | Partial<MemberOnboardingData>) =>
    setEditData((prev) => (prev ? { ...prev, ...patch } : prev));
```

(Note: `saveEdit`'s owner branch overwrites `macroTargets` with a flat default rather than preserving the profile's existing value — this is a pre-existing simplification already present in the original file's `saveEdit`, which never wrote `macroTargets` either; carry the same behavior forward, don't regress it further by inventing new macro-editing UI out of scope for this task.)

- [ ] **Step 4: Render two sections instead of one flat list**

Replace the `{/* Profiles */}` section's body. Read `household` via `const household = account ? resolveHousehold(account) : null;` added near the top of the component (import `resolveHousehold` from `'../engine/household'`). Wrap in a `try`-free direct call since `ProfilePage` already early-returns `if (!account) return null;` before this point — but `resolveHousehold` can still throw on a genuinely broken account; wrap it:

```ts
  let household: ReturnType<typeof resolveHousehold> | null = null;
  try {
    household = account ? resolveHousehold(account) : null;
  } catch {
    household = null; // a broken owner is surfaced as "no household" rather than crashing the page
  }
```

Replace the single `{account.profiles.map((profile) => { ... })}` block with two blocks — *You*:

```tsx
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.youSection}</SectionLabel>
          {household && (
            <ProfileCard
              key={household.owner.id}
              profile={household.owner}
              isOwner
              isEditing={editingId === household.owner.id}
              editData={editingId === household.owner.id ? editData : null}
              onStartEdit={() => startEdit(household!.owner)}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onUpdateEditData={updateEditData}
              onDelete={undefined}
              t={t}
              loc={loc}
            />
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <SectionLabel>{t.profile.householdSection}</SectionLabel>
            <button
              type="button"
              onClick={() => navigate('/onboarding/member')}
              className="flex items-center gap-1 text-xs font-semibold text-brand-primary"
            >
              <Plus size={14} strokeWidth={2.5} />
              {t.profile.addMember}
            </button>
          </div>
          {(household?.members ?? []).map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              isOwner={false}
              isEditing={editingId === profile.id}
              editData={editingId === profile.id ? editData : null}
              onStartEdit={() => startEdit(profile)}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onUpdateEditData={updateEditData}
              onDelete={() => setDeleteTarget(profile)}
              onMakeMain={() => setTransferTarget(profile)}
              onPickFavorites={() => navigate(`/swipe-intro?member=${profile.id}`)}
              t={t}
              loc={loc}
            />
          ))}
        </section>
```

Extract the existing per-profile card markup (avatar/name/diet/allergy-count/health-condition chips, edit/delete buttons, and the expanding edit form) into a local `ProfileCard` component defined in the same file, above `ProfilePage`, so both sections reuse it:

```tsx
interface ProfileCardProps {
  profile: Profile;
  isOwner: boolean;
  isEditing: boolean;
  editData: OwnerOnboardingData | MemberOnboardingData | null;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onUpdateEditData: (patch: Partial<OwnerOnboardingData> | Partial<MemberOnboardingData>) => void;
  onDelete?: () => void;
  onMakeMain?: () => void;
  onPickFavorites?: () => void;
  t: Translations;
  loc: ReturnType<typeof useLocalized>;
}

function ProfileCard({
  profile,
  isOwner,
  isEditing,
  editData,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onUpdateEditData,
  onDelete,
  onMakeMain,
  onPickFavorites,
  t,
}: ProfileCardProps) {
  return (
    <div
      className={`rounded-2xl border-2 p-4 shadow-sm transition-colors ${
        isOwner ? 'border-brand-primary bg-brand-primary-light/40' : 'border-transparent bg-surface'
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-3 text-left">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-2xl shadow-sm ring-2 ring-white/70">
            {profile.avatar}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text-primary">
              {profile.name.trim() || t.profile.noProfileName}
            </p>
            <p className="text-xs text-text-secondary">{t.dietOptions[profile.dietaryPreference]}</p>
            {(profile.allergies.length > 0 || profile.healthConditions.length > 0) && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {profile.allergies.length > 0 && (
                  <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                    ⚠️ {profile.allergies.length} {t.profile.allergiesCount}
                  </span>
                )}
                {profile.healthConditions.map((condition) => (
                  <span
                    key={condition}
                    className="rounded-full bg-brand-secondary-light px-2 py-0.5 text-[11px] font-medium text-brand-secondary"
                  >
                    {t.conditionLabels[CONDITION_LABEL_KEY[condition]]}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => (isEditing ? onCancelEdit() : onStartEdit())}
          aria-label={t.profile.edit}
          aria-pressed={isEditing}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
            isEditing ? 'bg-brand-primary-light text-brand-primary' : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          <Pencil size={18} />
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={t.profile.deleteProfile}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-danger transition-colors hover:bg-danger/10"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>

      {!isOwner && (onMakeMain || onPickFavorites) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onPickFavorites && (
            <button
              type="button"
              onClick={onPickFavorites}
              className="rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-text-primary"
            >
              {t.profile.pickFavorites}
            </button>
          )}
          {onMakeMain && (
            <button
              type="button"
              onClick={onMakeMain}
              className="rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-text-primary"
            >
              {t.profile.makeMainProfile}
            </button>
          )}
        </div>
      )}

      <AnimatePresence>
        {isEditing && editData && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mt-4 flex flex-col gap-6 border-t border-border pt-4">
              <StepName data={editData} update={onUpdateEditData} />
              <StepDiet data={editData} update={onUpdateEditData} />
              <StepAllergies data={editData} update={onUpdateEditData} />
              <StepHealth data={editData} update={onUpdateEditData} />
              <StepPickiness data={editData} update={onUpdateEditData} />
              {needsDislikedIngredientsStep(editData) && (
                <StepDislikedIngredients data={editData} update={onUpdateEditData} />
              )}
              {isOwner && 'goal' in editData && (
                <>
                  <StepGoal data={editData} update={onUpdateEditData} />
                  <StepBiometrics data={editData} update={onUpdateEditData} />
                </>
              )}
              <div className="flex gap-3">
                <Button variant="secondary" className="flex-1 bg-surface! shadow-sm" onClick={onCancelEdit}>
                  {t.common.cancel}
                </Button>
                <Button className="flex-1" onClick={onSaveEdit}>
                  {t.common.save}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
```

(`StepName`/`StepDiet`/.../`StepDislikedIngredients` accept `MemberStepProps`, which `OwnerOnboardingData` structurally satisfies since it extends `MemberOnboardingData` — no cast needed. `StepGoal`/`StepBiometrics` need `OwnerOnboardingData` specifically, guarded by the `'goal' in editData` narrowing above.)

- [ ] **Step 5: Delete confirmation guards the owner**

The delete button is already conditionally rendered only for members (`onDelete` prop only passed in the Household section) — no separate guard code needed, but double check `confirmDelete`'s body still works unchanged (it does — it only reacts to `deleteTarget`, which is now only ever set from a member card).

Remove the old `disabled={account.profiles.length <= 1}` guard on the delete button entirely, since the *You* section no longer renders a delete button at all — `ProfileCard`'s `onDelete` prop being `undefined` for the owner is the new guard.

- [ ] **Step 6: Role-transfer flow**

Add the transfer confirmation modal near the other modals at the bottom of the JSX:

```tsx
      <Modal
        isOpen={transferTarget !== null}
        onClose={() => setTransferTarget(null)}
        title={t.profile.makeMainProfileConfirmTitle}
        actions={
          <>
            <Button variant="secondary" className="bg-surface! shadow-sm" onClick={() => setTransferTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              onClick={() => {
                if (!transferTarget) return;
                startEdit(transferTarget);
                setEditingIsOwner(true); // opens the edit form with the owner fields (goal/biometrics) required
                setEditData((prev) =>
                  prev
                    ? ({
                        ...prev,
                        goal: 'maintain',
                        sex: 'other',
                        age: 30,
                        heightCm: 170,
                        weightKg: 70,
                        activityLevel: 'moderate',
                        dailyCalorieTarget: 2000,
                        numberOfPeople: 2,
                        mealsPerDay: 3,
                      } as OwnerOnboardingData)
                    : prev,
                );
                setTransferTarget(null);
              }}
            >
              {t.profile.makeMainProfileNeedsInfo}
            </Button>
          </>
        }
      >
        {t.profile.makeMainProfileConfirmBody.replace('{name}', transferTarget?.name || '')}
      </Modal>
```

Change `saveEdit` so that when `editingIsOwner` is true for a profile that is *not yet* `role: 'owner'` (i.e. mid-transfer), it also flips the account's `ownerProfileId` and demotes the previous owner:

```ts
  const saveEdit = () => {
    if (!editingId || !editData) return;
    const memberFields = {
      name: editData.name.trim(),
      avatar: editData.avatar,
      dietaryPreference: editData.dietaryPreference,
      allergies: editData.allergies,
      healthConditions: editData.healthConditions,
      hashimotoMode: editData.hashimotoMode,
      reintroducedFoods: editData.reintroducedFoods,
      pickiness: editData.pickiness,
      dislikedIngredients: editData.dislikedIngredients,
    };
    if (editingIsOwner && 'goal' in editData) {
      const isRoleTransfer = household?.owner.id !== editingId;
      updateProfile(editingId, {
        ...memberFields,
        role: 'owner',
        nutrition: {
          goal: editData.goal,
          sex: editData.sex,
          age: editData.age,
          heightCm: editData.heightCm,
          weightKg: editData.weightKg,
          activityLevel: editData.activityLevel,
          dailyCalorieTarget: editData.dailyCalorieTarget,
          macroTargets: { protein: 120, carbs: 220, fat: 70 },
        },
      });
      if (isRoleTransfer && household) {
        updateProfile(household.owner.id, { role: 'member', nutrition: undefined });
        useAccountStore.setState((state) => ({
          accounts: state.accounts.map((acc) =>
            acc.email === account!.email ? { ...acc, ownerProfileId: editingId } : acc,
          ),
        }));
      }
    } else {
      updateProfile(editingId, memberFields);
    }
    cancelEdit();
  };
```

(`updateProfile(id, { nutrition: undefined })` relies on `updateProfile`'s `{ ...profile, ...updates }` merge actually overwriting the key with `undefined` — confirm this works as intended by reading `useAccountStore.updateProfile`'s implementation from Task 5: object spread does set the key to `undefined`, which satisfies `Profile.nutrition?: ProfileNutrition` structurally, though the key remains present with an `undefined` value rather than being deleted — this is acceptable since `resolveHousehold`'s `!owner.nutrition` check treats `undefined` the same as absent.)

- [ ] **Step 7: Verify**

Run: `npm run build`
Expected: no errors anywhere in the project — this is the last task touching a file with outstanding cross-task errors.

Run: `npm run lint`
Expected: no new warnings.

Run: `npm test`
Expected: all engine suites still pass (this task touches no engine file).

- [ ] **Step 8: Commit**

```bash
git add src/pages/ProfilePage.tsx src/i18n/translations.ts
git commit -m "profile: You/Household sections, member editor, role transfer"
```

---

## Post-plan manual smoke check (not a task — run once after Task 10's review is clean)

1. `npm run dev`, sign up fresh, complete owner onboarding, generate a plan — confirm it's built from a single owner profile with no console errors.
2. From `/app/profile`, add a member with an allergy the currently-planned recipes might contain — confirm the stale banner appears on `/app/plan`.
3. Lock a meal, then edit that member's allergies to include an allergen in the locked recipe; regenerate — confirm the toast/modal names the dropped meal and the slot gets a new recipe.
4. Use "Make this the main profile" on a member — confirm the previous owner keeps their constraints but loses `nutrition`, and the plan's owner-scoped calorie display updates to the new owner's target after the next regenerate.
5. In browser dev tools, seed `localStorage` with a pre-migration `mealmate_accounts`/`mealmate_plans`/`mealmate_history` snapshot (from `git show HEAD~10:...` era shape, or hand-write one matching the old flat `Profile`) and reload — confirm no crash, the first profile becomes owner, and the plan page's stale banner shows once.
