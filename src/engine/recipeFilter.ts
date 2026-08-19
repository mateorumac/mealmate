import { healthFilters } from '../data/healthFilters';
import { AIP_NIGHTSHADES } from '../data/aip-exclusions';
import { pickyIngredients } from '../data/pickyIngredients';
import type { Profile } from '../types/account';
import type { DietaryPreference } from '../types/common';
import type { Recipe } from '../types/recipe';

/** Restrictiveness ranking, most restrictive first. Keto/paleo are not part of this ladder. */
const DIET_RANK: DietaryPreference[] = ['vegan', 'vegetarian', 'pescatarian', 'omnivore'];

/** For a given required diet, which dietaryTags on a recipe satisfy it. */
const DIET_SATISFIES: Partial<Record<DietaryPreference, DietaryPreference[]>> = {
  vegan: ['vegan'],
  vegetarian: ['vegan', 'vegetarian'],
  pescatarian: ['vegan', 'vegetarian', 'pescatarian'],
};

function mostRestrictiveDiet(profiles: Profile[]): DietaryPreference | null {
  for (const diet of DIET_RANK) {
    if (profiles.some((profile) => profile.dietaryPreference === diet)) return diet;
  }
  return null;
}

/** Builds a matcher for a picky-ingredient key (or free-text disliked ingredient) against an ingredient's English name. */
function ingredientKeyPattern(key: string): RegExp {
  const known = pickyIngredients.find((option) => option.key === key);
  const text = known ? known.label.en : key;
  const escaped = text.replace(/[-\s]+/g, '.').replace(/[.*+?^${}()|[\]\\]/g, (m) =>
    m === '.' ? m : `\\${m}`,
  );
  return new RegExp(escaped, 'i');
}

function recipeContainsIngredient(recipe: Recipe, key: string): boolean {
  const pattern = ingredientKeyPattern(key);
  return recipe.ingredients.some((ingredient) => pattern.test(ingredient.name.en));
}

function recipeHasNightshade(recipe: Recipe): boolean {
  if (recipe.nightshadeIngredients.length > 0) return true;
  return recipe.ingredients.some((ingredient) =>
    AIP_NIGHTSHADES.some((pattern) => pattern.test(ingredient.name.en.toLowerCase())),
  );
}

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
