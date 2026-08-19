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
