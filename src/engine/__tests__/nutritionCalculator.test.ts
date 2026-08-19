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
