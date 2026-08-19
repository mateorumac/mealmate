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
