/**
 * Fetches recipes from the Spoonacular API in batches, across meal types
 * and cuisines, caching raw responses so the process is resumable across
 * multiple days (Spoonacular's free tier caps daily points).
 *
 * Usage: npx tsx scripts/fetch-recipes.ts
 * Requires: SPOONACULAR_API_KEY environment variable.
 * Secondary mode: npm run fetch-recipes:secondary
 *
 * Run it once a day until "All batches complete" is printed — it picks up
 * where the previous run left off, and stops itself before blowing the
 * daily point budget.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MealType } from '../src/types/common';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const isSecondaryRun = process.argv.includes('--secondary');
const isFreshPrimaryRun = process.argv.includes('--primary-new');
const isOffsetRun = isSecondaryRun || isFreshPrimaryRun;
const API_KEY = isSecondaryRun
  ? process.env.SPOONACULAR_API_KEY_2
  : process.env.SPOONACULAR_API_KEY;
if (!API_KEY) {
  console.error(
    `Missing ${isSecondaryRun ? 'SPOONACULAR_API_KEY_2' : 'SPOONACULAR_API_KEY'} environment variable.\n` +
      'Get a free key at https://spoonacular.com/food-api and set it, e.g.:\n' +
      '  SPOONACULAR_API_KEY=xxxx npx tsx scripts/fetch-recipes.ts',
  );
  process.exit(1);
}

const CACHE_DIR = path.join(__dirname, 'cache');
const RAW_CACHE_PATH = path.join(CACHE_DIR, 'raw-recipes.json');
const LOG_NAME = isSecondaryRun ? 'fetch-log-secondary.json' : isFreshPrimaryRun ? 'fetch-log-primary-new.json' : 'fetch-log.json';
const LOG_PATH = path.join(CACHE_DIR, LOG_NAME);

const DAILY_POINT_LIMIT = 150;
const DAILY_POINT_WARNING = 130;
/** Conservative fallback cost per result when Spoonacular's quota headers aren't present. */
const FALLBACK_POINTS_PER_RESULT = 1;

interface Batch {
  id: string;
  ourMealType: MealType;
  /** Spoonacular's `type` search param (main course, breakfast, snack, salad, soup...). */
  type?: string;
  cuisine?: string;
  query: string;
  diet?: string;
  excludeIngredients?: string;
  offset?: number;
  number: number;
}

// ~290 recipes across 19 batches, grouped so a batch can be run to completion
// in one API call each. Numbers sum close to the 300 target from the brief.
const BATCHES: Batch[] = [
  // Breakfasts (60)
  { id: 'breakfast-healthy', ourMealType: 'breakfast', type: 'breakfast', query: 'healthy breakfast', number: 15 },
  { id: 'breakfast-quick', ourMealType: 'breakfast', type: 'breakfast', query: 'quick breakfast', number: 15 },
  { id: 'breakfast-protein', ourMealType: 'breakfast', type: 'breakfast', query: 'high protein breakfast', number: 15 },
  { id: 'breakfast-smoothie-bowl', ourMealType: 'breakfast', type: 'breakfast', query: 'smoothie bowl', number: 15 },

  // Lunches (70)
  { id: 'lunch-bowls', ourMealType: 'lunch', query: 'bowl', number: 18 },
  { id: 'lunch-salads', ourMealType: 'lunch', type: 'salad', query: 'salad', number: 18 },
  { id: 'lunch-soups', ourMealType: 'lunch', type: 'soup', query: 'soup', number: 17 },
  { id: 'lunch-wraps', ourMealType: 'lunch', query: 'wrap', number: 17 },

  // Dinners (100)
  { id: 'dinner-chicken', ourMealType: 'dinner', type: 'main course', query: 'chicken', number: 13 },
  { id: 'dinner-vegetarian', ourMealType: 'dinner', type: 'main course', query: 'vegetarian dinner', diet: 'vegetarian', number: 13 },
  { id: 'dinner-seafood', ourMealType: 'dinner', type: 'main course', query: 'seafood', number: 13 },
  { id: 'dinner-pasta', ourMealType: 'dinner', type: 'main course', query: 'pasta', number: 12 },
  { id: 'dinner-stir-fry', ourMealType: 'dinner', type: 'main course', query: 'stir fry', number: 12 },
  { id: 'dinner-mediterranean', ourMealType: 'dinner', type: 'main course', cuisine: 'mediterranean', query: 'dinner', number: 12 },
  { id: 'dinner-italian', ourMealType: 'dinner', type: 'main course', cuisine: 'italian', query: 'dinner', number: 12 },
  { id: 'dinner-mexican', ourMealType: 'dinner', type: 'main course', cuisine: 'mexican', query: 'dinner', number: 13 },

  // AIP-specific (35) — paleo + excludes the most common nightshades/eggs.
  {
    id: 'aip-paleo-1',
    ourMealType: 'dinner',
    type: 'main course',
    query: 'paleo',
    diet: 'paleo',
    excludeIngredients: 'tomato,pepper,eggplant,potato,eggs',
    number: 18,
  },
  {
    id: 'aip-paleo-2',
    ourMealType: 'lunch',
    type: 'main course',
    query: 'paleo meal',
    diet: 'paleo',
    excludeIngredients: 'tomato,pepper,eggplant,potato,eggs',
    number: 17,
  },

  // Snacks (25)
  { id: 'snacks-healthy', ourMealType: 'snack', type: 'snack', query: 'healthy snack', number: 13 },
  { id: 'snacks-paleo', ourMealType: 'snack', type: 'snack', query: 'paleo snack', diet: 'paleo', number: 12 },
];

/**
 * The secondary key gets later result pages for the same search categories.
 * Three pages are available per category; the normal point guard still stops
 * the run before the configured daily budget is exceeded.
 */
const RUN_BATCHES: Batch[] = isOffsetRun
  ? [50, 100, 150].flatMap((offset) =>
      BATCHES.map((batch) => ({
        ...batch,
        id: `${batch.id}-secondary-${offset}`,
        offset,
      })),
    )
  : BATCHES;

interface RawCachedRecipe {
  // Spoonacular's response shape is large and loosely typed upstream —
  // we store it verbatim and let process-recipes.ts pick fields off it.
  id: number;
  _batchId: string;
  _ourMealType: MealType;
  [key: string]: unknown;
}

interface FetchLog {
  date: string;
  pointsUsedToday: number;
  completedBatchIds: string[];
}

function loadJson<T>(filePath: string, fallback: T): T {
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    console.warn(`Warning: could not parse ${filePath}, starting fresh.`);
    return fallback;
  }
}

function saveJson(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

async function fetchBatch(batch: Batch): Promise<{ results: RawCachedRecipe[]; pointsUsed: number }> {
  const params = new URLSearchParams({
    apiKey: API_KEY as string,
    query: batch.query,
    number: String(batch.number),
    addRecipeInformation: 'true',
    addRecipeNutrition: 'true',
    instructionsRequired: 'true',
    fillIngredients: 'true',
  });
  if (batch.type) params.set('type', batch.type);
  if (batch.cuisine) params.set('cuisine', batch.cuisine);
  if (batch.diet) params.set('diet', batch.diet);
  if (batch.excludeIngredients) params.set('excludeIngredients', batch.excludeIngredients);
  if (batch.offset !== undefined) params.set('offset', String(batch.offset));

  const url = `https://api.spoonacular.com/recipes/complexSearch?${params.toString()}`;
  const response = await fetch(url);

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Spoonacular request failed (${response.status}): ${body}`);
  }

  const quotaUsed = Number(response.headers.get('x-api-quota-used'));
  const quotaRequest = Number(response.headers.get('x-api-quota-request'));
  const pointsUsed = Number.isFinite(quotaRequest) && quotaRequest > 0
    ? quotaRequest
    : Number.isFinite(quotaUsed) && quotaUsed > 0
      ? quotaUsed
      : batch.number * FALLBACK_POINTS_PER_RESULT;

  const body = (await response.json()) as { results: Record<string, unknown>[] };
  const results: RawCachedRecipe[] = (body.results ?? []).map((r) => ({
    ...r,
    id: r.id as number,
    _batchId: batch.id,
    _ourMealType: batch.ourMealType,
  }));

  return { results, pointsUsed };
}

async function main() {
  const rawCache = loadJson<RawCachedRecipe[]>(RAW_CACHE_PATH, []);
  const cacheById = new Map(rawCache.map((r) => [r.id, r]));

  let log = loadJson<FetchLog>(LOG_PATH, {
    date: todayIso(),
    pointsUsedToday: 0,
    completedBatchIds: [],
  });

  if (log.date !== todayIso()) {
    log = { date: todayIso(), pointsUsedToday: 0, completedBatchIds: log.completedBatchIds };
    console.log(`New day (${log.date}) — daily point budget reset.`);
  }

  const remainingBatches = RUN_BATCHES.filter((b) => !log.completedBatchIds.includes(b.id));

  if (remainingBatches.length === 0) {
    console.log(`All batches complete. ${rawCache.length} unique recipes cached in ${RAW_CACHE_PATH}.`);
    console.log('Run `npm run process-recipes` next.');
    return;
  }

  console.log(`${remainingBatches.length} batch(es) remaining. Cached so far: ${rawCache.length} recipes.`);

  for (const batch of remainingBatches) {
    const estimatedCost = batch.number * FALLBACK_POINTS_PER_RESULT;
    if (log.pointsUsedToday + estimatedCost > DAILY_POINT_LIMIT) {
      console.log(
        `Stopping for today: batch "${batch.id}" would likely exceed the ${DAILY_POINT_LIMIT}-point daily limit ` +
          `(used ${log.pointsUsedToday} so far). Run this script again tomorrow to continue.`,
      );
      break;
    }

    process.stdout.write(`Fetching batch "${batch.id}" (${batch.number} recipes)... `);
    try {
      const { results, pointsUsed } = await fetchBatch(batch);

      let newCount = 0;
      for (const recipe of results) {
        if (!cacheById.has(recipe.id)) {
          newCount++;
        }
        // Later batches overwrite earlier duplicates with the same data — harmless, keeps things simple.
        cacheById.set(recipe.id, recipe);
      }

      log.pointsUsedToday += pointsUsed;
      log.completedBatchIds.push(batch.id);

      const merged = Array.from(cacheById.values());
      saveJson(RAW_CACHE_PATH, merged);
      saveJson(LOG_PATH, log);

      console.log(`done (${newCount} new, ${results.length - newCount} duplicate, ~${pointsUsed} pts).`);

      if (log.pointsUsedToday >= DAILY_POINT_WARNING) {
        console.warn(
          `Warning: ${log.pointsUsedToday}/${DAILY_POINT_LIMIT} daily points used. Stopping to stay under budget.`,
        );
        break;
      }
    } catch (err) {
      console.log('failed.');
      console.error(err instanceof Error ? err.message : err);
      console.error(`Batch "${batch.id}" was not marked complete — it will be retried on the next run.`);
      break;
    }
  }

  const finalCache = loadJson<RawCachedRecipe[]>(RAW_CACHE_PATH, []);
  const stillRemaining = RUN_BATCHES.filter((b) => !log.completedBatchIds.includes(b.id));
  console.log(`\nCached recipes: ${finalCache.length}. Batches remaining: ${stillRemaining.length}/${RUN_BATCHES.length}.`);
  if (stillRemaining.length > 0) {
    console.log('Run this script again (today or tomorrow) to continue fetching.');
  } else {
    console.log('All batches complete! Run `npm run process-recipes` next.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
