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
