import { describe, expect, it } from 'vitest';
import { diagnoseHardConstraintFailure, filterRecipes, passesHardConstraints } from '../recipeFilter';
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

describe('diagnoseHardConstraintFailure', () => {
  it('agrees with passesHardConstraints on every check (single source of truth)', () => {
    const profiles = [makeProfile({ id: 'owner1', role: 'owner', allergies: ['dairy'] })];
    const recipe = makeRecipe({ allergens: ['dairy'] });
    expect(diagnoseHardConstraintFailure(recipe, profiles)).toEqual({ type: 'allergen', allergen: 'dairy' });
    expect(passesHardConstraints(recipe, profiles)).toBe(false);
  });

  it('returns null for a recipe that passes every check', () => {
    const profiles = [makeProfile()];
    expect(diagnoseHardConstraintFailure(makeRecipe(), profiles)).toBeNull();
  });

  it('diagnoses a moderate-Hashimoto nightshade failure detected only via ingredient-text matching (not the nightshadeIngredients array)', () => {
    // This is the exact case that used to slip through a hand-duplicated diagnostic in
    // PlanPage.tsx: a recipe whose `nightshadeIngredients` array is empty (so a naive check
    // based only on that array's length sees "no nightshades"), but whose ingredient list
    // contains a real nightshade the AIP_NIGHTSHADES regex catches via text matching (mirroring
    // recipeHasNightshade's fallback path). passesHardConstraints must fail it, and
    // diagnoseHardConstraintFailure must report it as a 'hashimoto' failure, not silently pass
    // or report the wrong reason.
    const profiles = [
      makeProfile({ id: 'owner1', role: 'owner', healthConditions: ['hashimoto'], hashimotoMode: 'moderate' }),
    ];
    const recipe = makeRecipe({
      nightshadeIngredients: [], // empty — the array-based check alone would miss this
      ingredients: [{ name: { hr: 'rajčica', en: 'tomato' }, amount: 2, unit: 'pcs' }],
    });

    expect(passesHardConstraints(recipe, profiles, 'moderate', [])).toBe(false);
    expect(diagnoseHardConstraintFailure(recipe, profiles, 'moderate', [])).toEqual({ type: 'hashimoto' });
  });

  it('passes a moderate-Hashimoto nightshade recipe once every text-matched nightshade is reintroduced', () => {
    const profiles = [
      makeProfile({ id: 'owner1', role: 'owner', healthConditions: ['hashimoto'], hashimotoMode: 'moderate' }),
    ];
    const recipe = makeRecipe({
      nightshadeIngredients: ['tomato'],
      ingredients: [{ name: { hr: 'rajčica', en: 'tomato' }, amount: 2, unit: 'pcs' }],
    });

    expect(diagnoseHardConstraintFailure(recipe, profiles, 'moderate', ['tomato'])).toBeNull();
  });

  it('diagnoses a diet failure', () => {
    const profiles = [makeProfile({ id: 'owner1', role: 'owner', dietaryPreference: 'vegan' })];
    const recipe = makeRecipe({ dietaryTags: ['omnivore'] });
    expect(diagnoseHardConstraintFailure(recipe, profiles)).toEqual({ type: 'diet' });
  });

  it('diagnoses a non-Hashimoto health-condition failure', () => {
    const profiles = [makeProfile({ id: 'owner1', role: 'owner', healthConditions: ['celiac'] })];
    const glutenRecipe = makeRecipe({ allergens: ['gluten'] });
    const failure = diagnoseHardConstraintFailure(glutenRecipe, profiles);
    expect(failure).toEqual({ type: 'health', condition: 'celiac' });
  });
});
