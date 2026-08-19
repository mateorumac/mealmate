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
  return { owner: owner as Profile & { nutrition: ProfileNutrition }, members, all: [owner as Profile & { nutrition: ProfileNutrition }, ...members], settings: account.settings };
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
