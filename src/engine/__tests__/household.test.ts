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
