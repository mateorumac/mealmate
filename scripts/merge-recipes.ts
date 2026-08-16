/**
 * Combines the starter recipe set already in src/data/recipes.json, the
 * hand-written Croatian recipes, and (if present) the translated
 * Spoonacular batch into the final src/data/recipes.json — validating
 * every recipe's required fields and printing a distribution summary.
 *
 * Usage: npx tsx scripts/merge-recipes.ts
 * Safe to run repeatedly: recipes are de-duplicated by id, and re-running
 * without a fresh Spoonacular fetch just re-validates what's already there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Recipe } from '../src/types/recipe';
import { croatianRecipes } from '../src/data/croatian-recipes';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ROOT = path.join(__dirname, '..');
const RECIPES_PATH = path.join(ROOT, 'src', 'data', 'recipes.json');
const TRANSLATED_PATH = path.join(__dirname, 'cache', 'translated-recipes.json');

function loadExistingRecipes(): Recipe[] {
  if (!fs.existsSync(RECIPES_PATH)) return [];
  return JSON.parse(fs.readFileSync(RECIPES_PATH, 'utf8'));
}

function loadTranslatedRecipes(): Recipe[] {
  if (!fs.existsSync(TRANSLATED_PATH)) {
    console.log(
      `No translated Spoonacular batch found at ${TRANSLATED_PATH} — merging without it.\n` +
        'Run the full pipeline (npm run build-recipes) to include Spoonacular recipes.',
    );
    return [];
  }
  return JSON.parse(fs.readFileSync(TRANSLATED_PATH, 'utf8'));
}

const REQUIRED_STRING_FIELDS: (keyof Recipe)[] = ['id', 'emoji', 'cuisine', 'difficulty'];

function validateRecipe(recipe: Recipe): string[] {
  const errors: string[] = [];

  for (const field of REQUIRED_STRING_FIELDS) {
    if (!recipe[field] || typeof recipe[field] !== 'string') {
      errors.push(`missing/invalid "${field}"`);
    }
  }
  if (!recipe.name?.hr || !recipe.name?.en) errors.push('missing bilingual name');
  if (!recipe.description?.hr || !recipe.description?.en) errors.push('missing bilingual description');
  if (!Array.isArray(recipe.mealType) || recipe.mealType.length === 0) errors.push('missing mealType');
  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) errors.push('missing ingredients');
  if (!Array.isArray(recipe.steps) || recipe.steps.length === 0) errors.push('missing steps');
  if (recipe.steps?.some((s) => !s.hr || !s.en)) errors.push('a step is missing hr or en text');
  if (recipe.ingredients?.some((i) => !i.name?.hr || !i.name?.en)) errors.push('an ingredient is missing hr or en name');
  if (!recipe.nutrition || typeof recipe.nutrition.calories !== 'number') errors.push('missing/invalid nutrition');
  if (typeof recipe.prepTime !== 'number' || typeof recipe.cookTime !== 'number') errors.push('missing prep/cook time');
  if (typeof recipe.servings !== 'number' || recipe.servings <= 0) errors.push('missing/invalid servings');
  if (typeof recipe.aipCompatible !== 'boolean') errors.push('missing aipCompatible');
  if (typeof recipe.inflammatoryScore !== 'number') errors.push('missing inflammatoryScore');
  if (typeof recipe.isPickyEaterSafe !== 'boolean') errors.push('missing isPickyEaterSafe');
  if (typeof recipe.isCroatianTraditional !== 'boolean') errors.push('missing isCroatianTraditional');

  return errors;
}

function printDistribution(recipes: Recipe[]) {
  const byMealType: Record<string, number> = {};
  const byCuisine: Record<string, number> = {};
  const byDifficulty: Record<string, number> = {};
  let aipCount = 0;
  let croatianCount = 0;
  let pickySafeCount = 0;

  for (const r of recipes) {
    for (const m of r.mealType) byMealType[m] = (byMealType[m] ?? 0) + 1;
    byCuisine[r.cuisine] = (byCuisine[r.cuisine] ?? 0) + 1;
    byDifficulty[r.difficulty] = (byDifficulty[r.difficulty] ?? 0) + 1;
    if (r.aipCompatible) aipCount++;
    if (r.isCroatianTraditional) croatianCount++;
    if (r.isPickyEaterSafe) pickySafeCount++;
  }

  console.log('\n--- Recipe distribution ---');
  console.log(`Total: ${recipes.length}`);
  console.log('By meal type:', byMealType);
  console.log('By cuisine:', byCuisine);
  console.log('By difficulty:', byDifficulty);
  console.log(`AIP-compatible: ${aipCount}`);
  console.log(`Croatian traditional: ${croatianCount}`);
  console.log(`Picky-eater safe: ${pickySafeCount}`);
}

function main() {
  const starterRecipes = loadExistingRecipes();
  const translatedRecipes = loadTranslatedRecipes();

  const byId = new Map<string, Recipe>();
  // Order matters only for which copy wins on an id collision; sources use
  // disjoint id prefixes (st-/hr-/sp-) in practice, so this never happens.
  for (const r of [...starterRecipes, ...(croatianRecipes as Recipe[]), ...translatedRecipes]) {
    byId.set(r.id, r);
  }

  const merged = Array.from(byId.values());
  const valid: Recipe[] = [];
  let invalidCount = 0;

  for (const recipe of merged) {
    const errors = validateRecipe(recipe);
    if (errors.length > 0) {
      invalidCount++;
      console.warn(`Skipping invalid recipe "${recipe.id ?? '(no id)'}": ${errors.join(', ')}`);
      continue;
    }
    valid.push(recipe);
  }

  valid.sort((a, b) => a.id.localeCompare(b.id));

  fs.writeFileSync(RECIPES_PATH, JSON.stringify(valid, null, 2), 'utf8');

  console.log(`\nMerged ${valid.length} valid recipes (${invalidCount} skipped as invalid).`);
  console.log(`Written to ${RECIPES_PATH}`);
  printDistribution(valid);
}

main();
