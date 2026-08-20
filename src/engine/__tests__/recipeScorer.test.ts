import { afterEach, describe, expect, it, vi } from 'vitest';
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
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('a member with no cuisine preferences at all does not dilute the owner score', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0); // neutralize the tie-breaker term for an exact comparison

    const recipe = makeRecipe();
    const ownerOnly = [makeProfile({ id: 'owner1', role: 'owner', cuisinePreferences: ['italian'] })];
    const ownerPlusEmptyMember = [
      ...ownerOnly,
      makeProfile({ id: 'm1', cuisinePreferences: [] }),
    ];

    const scoreOwnerOnly = scoreRecipe(recipe, ownerOnly, new Set(), 'dinner', 0, 0, 0);
    const scoreWithEmptyMember = scoreRecipe(recipe, ownerPlusEmptyMember, new Set(), 'dinner', 0, 0, 0);

    // With the tie-breaker neutralized, a member with no cuisine preferences at all must not
    // change the score at all — the old (buggy) implementation divided by profiles.length (2)
    // instead of the with-preferences count (1), scoring this 0.75 points lower.
    expect(scoreWithEmptyMember).toBeCloseTo(scoreOwnerOnly, 5);
  });
});
