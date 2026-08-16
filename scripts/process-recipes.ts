/**
 * Transforms raw Spoonacular responses (scripts/cache/raw-recipes.json,
 * produced by fetch-recipes.ts) into the app's Recipe interface, applying
 * all local auto-tagging logic. No network calls — everything here runs
 * off the cached data.
 *
 * Usage: npx tsx scripts/process-recipes.ts
 * Output: scripts/cache/processed-recipes.json (an array of Recipe objects,
 * English-only — run `npm run translate-recipes` next to fill in Croatian).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Allergen, Cuisine, DietaryPreference, FlavorProfile, GroceryCategory, MealType } from '../src/types/common';
import type { Difficulty, Ingredient, NutritionInfo, Recipe } from '../src/types/recipe';
import { checkAipCompatibility, findNightshadeIngredients } from '../src/data/aip-exclusions';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CACHE_DIR = path.join(__dirname, 'cache');
const RAW_CACHE_PATH = path.join(CACHE_DIR, 'raw-recipes.json');
const PROCESSED_PATH = path.join(CACHE_DIR, 'processed-recipes.json');

// --- Raw Spoonacular shape (only the fields we read) ---

interface SpoonacularNutrient {
  name: string;
  amount: number;
  unit: string;
}

interface SpoonacularIngredient {
  name: string;
  aisle?: string;
  measures?: {
    metric?: { amount: number; unitShort: string };
  };
}

interface SpoonacularInstructionStep {
  number: number;
  step: string;
}

interface RawSpoonacularRecipe {
  id: number;
  title: string;
  image?: string;
  readyInMinutes?: number;
  servings?: number;
  dishTypes?: string[];
  cuisines?: string[];
  diets?: string[];
  glutenFree?: boolean;
  dairyFree?: boolean;
  vegan?: boolean;
  vegetarian?: boolean;
  veryHealthy?: boolean;
  veryPopular?: boolean;
  cheap?: boolean;
  lowFodmap?: boolean;
  extendedIngredients?: SpoonacularIngredient[];
  analyzedInstructions?: { steps: SpoonacularInstructionStep[] }[];
  nutrition?: { nutrients: SpoonacularNutrient[] };
  _batchId: string;
  _ourMealType: MealType;
}

// --- Mapping tables ---

const CUISINE_MAP: Record<string, Cuisine> = {
  mediterranean: 'mediterranean',
  croatian: 'croatian',
  italian: 'italian',
  chinese: 'asian',
  japanese: 'asian',
  thai: 'asian',
  vietnamese: 'asian',
  korean: 'asian',
  asian: 'asian',
  mexican: 'mexican',
  american: 'american',
  southern: 'american',
  'middle eastern': 'middle-eastern',
  indian: 'indian',
  french: 'french',
};

const DISH_TYPE_TO_MEAL: Record<string, MealType> = {
  breakfast: 'breakfast',
  brunch: 'breakfast',
  salad: 'lunch',
  soup: 'lunch',
  'main course': 'dinner',
  'main dish': 'dinner',
  dinner: 'dinner',
  lunch: 'lunch',
  snack: 'snack',
  appetizer: 'snack',
  dessert: 'snack',
  'fingerfood': 'snack',
  drink: 'snack',
  beverage: 'snack',
};

const ALLERGEN_KEYWORDS: Partial<Record<Allergen, RegExp[]>> = {
  nuts: [/almond/, /cashew/, /walnut/, /pecan/, /pistachio/, /hazelnut/, /macadamia/, /peanut/],
  'tree-nuts': [/almond/, /cashew/, /walnut/, /pecan/, /pistachio/, /hazelnut/, /macadamia/, /brazil nut/, /pine nut/],
  eggs: [/\begg/],
  soy: [/\bsoy/, /tofu/, /edamame/, /tempeh/],
  shellfish: [/shrimp/, /prawn/, /crab/, /lobster/, /clam/, /mussel/, /scallop/, /oyster/],
  fish: [/salmon/, /tuna/, /\bcod\b/, /anchov/, /sardine/, /mackerel/, /trout/, /halibut/, /bass\b/, /\bfish\b/],
  sesame: [/sesame/, /tahini/],
};

const AISLE_TO_CATEGORY: [RegExp, GroceryCategory][] = [
  [/produce/i, 'produce'],
  [/dairy|milk|eggs|cheese/i, 'dairy'],
  [/meat/i, 'meat'],
  [/seafood|fish/i, 'seafood'],
  [/frozen/i, 'frozen'],
  [/bakery|bread/i, 'bakery'],
  [/spices|seasoning/i, 'spices'],
  [/oil|vinegar|salad dressing/i, 'oils'],
  [/beverages|alcoholic/i, 'beverages'],
  [/baking|pasta|rice|canned|jarred|condiments|nut|grain/i, 'pantry'],
];

const ANTI_INFLAMMATORY_KEYWORDS = [
  /salmon/, /sardine/, /mackerel/, /tuna/, /spinach/, /kale/, /turmeric/, /ginger/,
  /olive oil/, /blueberr/, /walnut/, /broccoli/, /avocado/, /green tea/,
];
const PRO_INFLAMMATORY_KEYWORDS = [
  /sugar/, /corn syrup/, /white flour/, /white bread/, /fried/, /margarine/,
  /soda/, /processed/, /vegetable oil/, /shortening/,
];

const SELENIUM_KEYWORDS = [/salmon/, /tuna/, /\bcod\b/, /sardine/, /mackerel/, /anchov/, /turkey/, /mushroom/, /brazil nut/];
const OMEGA3_KEYWORDS = [/salmon/, /sardine/, /mackerel/, /walnut/, /flax/, /chia/];
const UNUSUAL_INGREDIENT_KEYWORDS = [
  /anchov/, /liver/, /organ meat/, /kidney/, /tripe/, /tongue/, /squid/, /octopus/,
  /blue cheese/, /gorgonzola/, /roquefort/, /snail/, /escargot/, /caviar/,
];

const EMOJI_KEYWORD_MAP: [RegExp, string][] = [
  [/pizza/i, '🍕'], [/burger/i, '🍔'], [/taco|burrito/i, '🌮'], [/sushi|poke/i, '🍣'],
  [/pasta|spaghetti|noodle/i, '🍝'], [/salad/i, '🥗'], [/soup|stew|chowder/i, '🍲'],
  [/smoothie/i, '🥤'], [/pancake|waffle/i, '🥞'], [/omelette|omelet|egg/i, '🍳'],
  [/salmon|fish/i, '🐟'], [/shrimp|prawn/i, '🍤'], [/chicken/i, '🍗'], [/beef|steak/i, '🥩'],
  [/pork/i, '🥓'], [/lamb/i, '🍖'], [/curry/i, '🍛'], [/rice|risotto/i, '🍚'],
  [/sandwich|wrap/i, '🥙'], [/bread|toast/i, '🍞'], [/cake|dessert|cookie/i, '🍰'],
  [/yogurt/i, '🥣'], [/avocado/i, '🥑'], [/vegetable|veggie/i, '🥦'], [/fruit|berry/i, '🍓'],
];

// --- Helpers ---

function getNutrientAmount(nutrients: SpoonacularNutrient[], name: string): number {
  const match = nutrients.find((n) => n.name.toLowerCase() === name.toLowerCase());
  return match ? Math.round(match.amount) : 0;
}

function mapNutrition(raw: RawSpoonacularRecipe): NutritionInfo {
  const nutrients = raw.nutrition?.nutrients ?? [];
  return {
    calories: getNutrientAmount(nutrients, 'Calories'),
    protein: getNutrientAmount(nutrients, 'Protein'),
    carbs: getNutrientAmount(nutrients, 'Carbohydrates'),
    fat: getNutrientAmount(nutrients, 'Fat'),
    fiber: getNutrientAmount(nutrients, 'Fiber'),
    sugar: getNutrientAmount(nutrients, 'Sugar'),
    sodium: getNutrientAmount(nutrients, 'Sodium'),
  };
}

function mapMealTypes(raw: RawSpoonacularRecipe): MealType[] {
  const fromDishTypes = (raw.dishTypes ?? [])
    .map((dt) => DISH_TYPE_TO_MEAL[dt.toLowerCase()])
    .filter((m): m is MealType => Boolean(m));
  const all = new Set<MealType>([raw._ourMealType, ...fromDishTypes]);
  return Array.from(all);
}

function mapCuisine(raw: RawSpoonacularRecipe): Cuisine {
  for (const c of raw.cuisines ?? []) {
    const mapped = CUISINE_MAP[c.toLowerCase()];
    if (mapped) return mapped;
  }
  return 'international';
}

function mapDifficulty(readyInMinutes: number): Difficulty {
  if (readyInMinutes <= 20) return 'easy';
  if (readyInMinutes <= 45) return 'medium';
  return 'hard';
}

function mapCategory(aisle: string | undefined): GroceryCategory {
  if (!aisle) return 'pantry';
  for (const [pattern, category] of AISLE_TO_CATEGORY) {
    if (pattern.test(aisle)) return category;
  }
  return 'pantry';
}

function mapIngredients(raw: RawSpoonacularRecipe): Ingredient[] {
  return (raw.extendedIngredients ?? []).map((ing) => {
    const metric = ing.measures?.metric;
    return {
      name: { en: ing.name, hr: ing.name }, // Croatian filled in by translate-recipes.ts
      amount: metric?.amount ?? 1,
      unit: metric?.unitShort ?? '',
      category: mapCategory(ing.aisle),
    };
  });
}

function mapSteps(raw: RawSpoonacularRecipe): { en: string; hr: string }[] {
  const steps = raw.analyzedInstructions?.[0]?.steps ?? [];
  return steps.map((s) => ({ en: s.step, hr: s.step })); // Croatian filled in by translate-recipes.ts
}

function detectAllergens(raw: RawSpoonacularRecipe, ingredientNames: string[]): Allergen[] {
  const allergens = new Set<Allergen>();
  if (raw.glutenFree === false) allergens.add('gluten');
  if (raw.dairyFree === false) allergens.add('dairy');

  for (const [allergen, patterns] of Object.entries(ALLERGEN_KEYWORDS) as [Allergen, RegExp[]][]) {
    if (ingredientNames.some((name) => patterns.some((p) => p.test(name)))) {
      allergens.add(allergen);
    }
  }
  return Array.from(allergens);
}

function mapDietaryTags(raw: RawSpoonacularRecipe): DietaryPreference[] {
  const tags = new Set<DietaryPreference>();
  const diets = (raw.diets ?? []).map((d) => d.toLowerCase());
  if (diets.includes('vegan')) tags.add('vegan');
  if (diets.includes('vegetarian') || raw.vegetarian) tags.add('vegetarian');
  if (diets.includes('pescatarian')) tags.add('pescatarian');
  if (diets.includes('ketogenic')) tags.add('keto');
  if (diets.includes('paleo') || diets.includes('primal')) tags.add('paleo');
  if (tags.size === 0) tags.add('omnivore');
  return Array.from(tags);
}

function computeInflammatoryScore(ingredientNames: string[]): number {
  let score = 0;
  for (const name of ingredientNames) {
    if (ANTI_INFLAMMATORY_KEYWORDS.some((p) => p.test(name))) score -= 0.15;
    if (PRO_INFLAMMATORY_KEYWORDS.some((p) => p.test(name))) score += 0.2;
  }
  return Math.max(-1, Math.min(1, Math.round(score * 100) / 100));
}

function detectFlavorProfile(raw: RawSpoonacularRecipe, ingredientNames: string[]): FlavorProfile[] {
  const profile = new Set<FlavorProfile>();
  const title = raw.title.toLowerCase();
  const isDessert = (raw.dishTypes ?? []).includes('dessert');

  if (/chili|cayenne|jalapeno|sriracha|hot sauce|spicy/.test(title) || ingredientNames.some((n) => /chili|cayenne|jalapeno|sriracha/.test(n))) {
    profile.add('spicy');
  }
  if (isDessert || ingredientNames.some((n) => /sugar|honey|maple syrup|chocolate/.test(n))) {
    profile.add('sweet');
  }
  if (ingredientNames.some((n) => /soy sauce|miso|parmesan|mushroom|fish sauce/.test(n))) {
    profile.add('umami');
  }
  if ((raw.dishTypes ?? []).includes('salad') || ingredientNames.some((n) => /lemon|lime|mint|cucumber/.test(n))) {
    profile.add('fresh');
  }
  if (ingredientNames.some((n) => /cream|butter|cheese/.test(n))) {
    profile.add('rich');
  }
  if ((raw.dishTypes ?? []).includes('soup') || (raw.dishTypes ?? []).includes('salad')) {
    profile.add('light');
  }
  if (profile.size === 0) profile.add('savory');
  return Array.from(profile);
}

function detectTags(raw: RawSpoonacularRecipe, ingredientNames: string[]): string[] {
  const tags: string[] = [];
  if (raw.veryHealthy) tags.push('healthy');
  if (raw.veryPopular) tags.push('popular');
  if (raw.cheap) tags.push('budget');
  if (raw.lowFodmap === false) tags.push('high-fodmap');
  if (ingredientNames.some((n) => /beef|liver|kidney|shrimp|prawn|anchov|sardine|beer/.test(n))) {
    tags.push('high-purine');
  }
  if (raw.readyInMinutes && raw.readyInMinutes <= 20) tags.push('quick');
  for (const dt of raw.dishTypes ?? []) tags.push(dt.toLowerCase().replace(/\s+/g, '-'));
  return Array.from(new Set(tags));
}

function pickEmoji(raw: RawSpoonacularRecipe): string {
  for (const [pattern, emoji] of EMOJI_KEYWORD_MAP) {
    if (pattern.test(raw.title)) return emoji;
  }
  if ((raw.dishTypes ?? []).includes('breakfast')) return '🍳';
  if ((raw.dishTypes ?? []).includes('dessert') || (raw.dishTypes ?? []).includes('snack')) return '🍎';
  return '🍽️';
}

function processRecipe(raw: RawSpoonacularRecipe): Recipe | null {
  if (!raw.extendedIngredients?.length || !raw.analyzedInstructions?.[0]?.steps?.length) {
    return null; // Skip incomplete entries rather than emit a broken recipe.
  }

  const ingredientNames = raw.extendedIngredients.map((i) => i.name.toLowerCase());
  const readyInMinutes = raw.readyInMinutes ?? 30;
  const prepTime = Math.max(5, Math.round(readyInMinutes * 0.3));
  const cookTime = Math.max(0, readyInMinutes - prepTime);

  const isUnusual = ingredientNames.some((n) => UNUSUAL_INGREDIENT_KEYWORDS.some((p) => p.test(n)));
  const isSpicyTitle = /spicy|hot\b/.test(raw.title.toLowerCase());

  return {
    id: `sp-${raw.id}`,
    emoji: pickEmoji(raw),
    imageUrl: raw.image,
    name: { en: raw.title, hr: raw.title }, // Croatian filled in by translate-recipes.ts
    description: { en: raw.title, hr: raw.title },
    mealType: mapMealTypes(raw),
    cuisine: mapCuisine(raw),
    prepTime,
    cookTime,
    servings: raw.servings ?? 2,
    difficulty: mapDifficulty(readyInMinutes),
    ingredients: mapIngredients(raw),
    steps: mapSteps(raw),
    nutrition: mapNutrition(raw),
    allergens: detectAllergens(raw, ingredientNames),
    dietaryTags: mapDietaryTags(raw),
    flavorProfile: detectFlavorProfile(raw, ingredientNames),
    tags: detectTags(raw, ingredientNames),
    aipCompatible: checkAipCompatibility(ingredientNames),
    inflammatoryScore: computeInflammatoryScore(ingredientNames),
    isPickyEaterSafe: !isUnusual && !isSpicyTitle,
    nightshadeIngredients: findNightshadeIngredients(ingredientNames),
    seleniumRich: ingredientNames.some((n) => SELENIUM_KEYWORDS.some((p) => p.test(n))),
    omega3Rich: ingredientNames.some((n) => OMEGA3_KEYWORDS.some((p) => p.test(n))),
    isCroatianTraditional: false,
  };
}

function main() {
  if (!fs.existsSync(RAW_CACHE_PATH)) {
    console.error(`No raw cache found at ${RAW_CACHE_PATH}. Run \`npm run fetch-recipes\` first.`);
    process.exit(1);
  }

  const raw: RawSpoonacularRecipe[] = JSON.parse(fs.readFileSync(RAW_CACHE_PATH, 'utf8'));
  const processed: Recipe[] = [];
  let skipped = 0;

  for (const r of raw) {
    const recipe = processRecipe(r);
    if (recipe) {
      processed.push(recipe);
    } else {
      skipped++;
    }
  }

  fs.writeFileSync(PROCESSED_PATH, JSON.stringify(processed, null, 2), 'utf8');

  console.log(`Processed ${processed.length} recipes (${skipped} skipped for missing ingredients/steps).`);
  console.log(`AIP-compatible: ${processed.filter((r) => r.aipCompatible).length}`);
  console.log(`Written to ${PROCESSED_PATH}`);
  console.log('Run `npm run translate-recipes` next.');
}

main();
