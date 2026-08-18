/**
 * Applies the ingredient dictionary (and lighter-weight heuristics for
 * titles and steps) to auto-translate the processed Spoonacular recipes
 * into Croatian.
 *
 * Usage: npx tsx scripts/translate-recipes.ts
 * Input: scripts/cache/processed-recipes.json (from process-recipes.ts)
 * Output: scripts/cache/translated-recipes.json
 *
 * This is a v1, best-effort translator: ingredient names are reliable
 * (dictionary lookup), titles use common structural patterns, and steps
 * fall back to partial Croatian with English words left in place where we
 * don't have a mapping. Good enough to ship; can be manually polished later.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Recipe } from '../src/types/recipe';
import { ingredientDictionary, translateIngredient } from '../src/data/ingredient-dictionary';
import { findLeftoverEnglishWords } from './lib/translationQuality';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const CACHE_DIR = path.join(__dirname, 'cache');
const PROCESSED_PATH = path.join(CACHE_DIR, 'processed-recipes.json');
const TRANSLATED_PATH = path.join(CACHE_DIR, 'translated-recipes.json');
const TITLE_OVERRIDES_PATH = path.join(__dirname, 'title-translations.hr.json');
const STEP_OVERRIDES_PATH = path.join(__dirname, 'step-translations.hr.json');

/**
 * Hand-translated Croatian titles, keyed by recipe id. The word-by-word
 * translator below is a rough fallback for titles it doesn't cover yet —
 * it can't get Croatian grammar right and leaves untranslatable words in
 * English (e.g. "Peanut maslac i Chocolate Oatmeal"). When fetch-recipes
 * pulls in new Spoonacular recipes, add proper translations for their ids
 * here rather than trusting the fallback.
 */
const titleOverrides: Record<string, string> = fs.existsSync(TITLE_OVERRIDES_PATH)
  ? JSON.parse(fs.readFileSync(TITLE_OVERRIDES_PATH, 'utf8'))
  : {};

/**
 * Hand-translated Croatian steps, keyed by recipe id, each value an array of
 * translated steps matching the English step order exactly. Steps have no
 * automated translator at all (translateStep is disabled — see below), so
 * only recipes listed here get Croatian instructions; everything else stays
 * in English until added here. Only add entries whose array length exactly
 * matches the recipe's English step count — mismatches are skipped with a
 * warning rather than applied partially.
 */
const stepOverrides: Record<string, string[]> = fs.existsSync(STEP_OVERRIDES_PATH)
  ? JSON.parse(fs.readFileSync(STEP_OVERRIDES_PATH, 'utf8'))
  : {};

// Common cooking verbs/connectors/nouns that show up constantly in recipe
// titles and steps but aren't "ingredients" — kept separate from the
// ingredient dictionary so each stays focused.
const COOKING_TERM_DICTIONARY: Record<string, string> = {
  grilled: 'na gradele',
  baked: 'pečeno',
  roasted: 'pečeno',
  fried: 'prženo',
  'pan-fried': 'prženo na tavi',
  'stir-fried': 'prženo uz miješanje',
  steamed: 'kuhano na pari',
  boiled: 'kuhano',
  sauteed: 'pirjano',
  braised: 'dinstano',
  poached: 'poširano',
  raw: 'sirovo',
  quick: 'brzo',
  easy: 'jednostavno',
  healthy: 'zdravo',
  homemade: 'domaće',
  classic: 'klasično',
  spicy: 'ljuto',
  creamy: 'kremasto',
  crispy: 'hrskavo',
  with: 's',
  and: 'i',
  or: 'ili',
  the: '',
  a: '',
  in: 'u',
  salad: 'salata',
  soup: 'juha',
  stew: 'gulaš',
  bowl: 'zdjela',
  sandwich: 'sendvič',
  wrap: 'omotani sendvič',
  smoothie: 'smoothie',
  pancakes: 'palačinke',
  toast: 'tost',
  skewers: 'ražnjići',
  meatballs: 'mesne okruglice',
};

function translateWord(word: string): string {
  const lower = word.toLowerCase();
  const cookingTerm = COOKING_TERM_DICTIONARY[lower];
  if (cookingTerm !== undefined) return cookingTerm;
  if (ingredientDictionary[lower]) return ingredientDictionary[lower];
  return word;
}

/**
 * Title translation via structural patterns first ("X with Y" -> "X s Y"),
 * falling back to word-by-word substitution.
 *
 * DISABLED FOR NOW: the word-by-word fallback below (translatePhrase) mixes
 * partial Croatian with leftover English and reads as broken ("Bosiljak
 * Marinated na gradele piletina"). Until every recipe has a hand-translated
 * title in title-translations.hr.json, untranslated titles/descriptions are
 * left in English rather than passed through the fallback. Re-enable by
 * restoring the `return translatePhrase(title)` path below.
 */
function translateTitle(title: string): string {
  return title;
}

/** Word-by-word substitution, trying multi-word ingredient phrases first. */
function translatePhrase(phrase: string): string {
  const words = phrase.split(/\s+/);
  const result: string[] = [];
  let i = 0;
  while (i < words.length) {
    // Try 3-word, then 2-word phrases against the ingredient dictionary before falling back to single words.
    let matched = false;
    for (const span of [3, 2]) {
      if (i + span > words.length) continue;
      const candidate = words
        .slice(i, i + span)
        .join(' ')
        .toLowerCase()
        .replace(/[^\w\s-]/g, '');
      if (ingredientDictionary[candidate]) {
        result.push(ingredientDictionary[candidate]);
        i += span;
        matched = true;
        break;
      }
    }
    if (matched) continue;

    const rawWord = words[i];
    const cleanWord = rawWord.replace(/[^\w-]/g, '');
    const translated = translateWord(cleanWord);
    if (translated !== '') {
      result.push(translated);
    }
    i++;
  }
  return capitalize(result.join(' ').replace(/\s+/g, ' ').trim());
}

function capitalize(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Best-effort: replace known words in a step sentence, leaving unknown
 * English words as-is.
 *
 * DISABLED FOR NOW: swapping isolated words leaves steps as an unreadable
 * mix of Croatian and English ("Kuhajte piletina until zlatno smeđe").
 * Steps are left in English until they can be properly translated. Re-enable
 * by restoring the word-substitution body below.
 */
function translateStep(step: string): string {
  return step;
}

function translateSteps(recipe: Recipe): Recipe['steps'] {
  const hrSteps = stepOverrides[recipe.id];
  if (hrSteps) {
    if (hrSteps.length === recipe.steps.length) {
      return recipe.steps.map((step, i) => ({ ...step, hr: hrSteps[i] }));
    }
    console.warn(
      `Warning: step-translations.hr.json entry for "${recipe.id}" has ${hrSteps.length} step(s), ` +
        `but the recipe has ${recipe.steps.length} — ignoring the override for this recipe.`,
    );
  }
  return recipe.steps.map((step) => ({ ...step, hr: translateStep(step.en) }));
}

function translateRecipe(recipe: Recipe): Recipe {
  return {
    ...recipe,
    name: { ...recipe.name, hr: titleOverrides[recipe.id] ?? translateTitle(recipe.name.en) },
    description: { ...recipe.description, hr: translateTitle(recipe.description.en) },
    ingredients: recipe.ingredients.map((ing) => ({
      ...ing,
      name: { ...ing.name, hr: translateIngredient(ing.name.en) },
    })),
    steps: translateSteps(recipe),
  };
}

function main() {
  if (!fs.existsSync(PROCESSED_PATH)) {
    console.error(`No processed recipes found at ${PROCESSED_PATH}. Run \`npm run process-recipes\` first.`);
    process.exit(1);
  }

  const recipes: Recipe[] = JSON.parse(fs.readFileSync(PROCESSED_PATH, 'utf8'));
  const translated = recipes.map(translateRecipe);
  const withoutOverride = recipes.filter((r) => !titleOverrides[r.id]);
  const brokenTitles = translated.filter(
    (r) => findLeftoverEnglishWords(r.name.en, r.name.hr).length > 0,
  );

  fs.writeFileSync(TRANSLATED_PATH, JSON.stringify(translated, null, 2), 'utf8');

  console.log(`Translated ${translated.length} recipes.`);
  if (withoutOverride.length > 0) {
    console.log(
      `${withoutOverride.length} title(s) have no hand-translated override and fell back to the ` +
        `word-by-word translator — add proper Croatian titles for these ids to ${TITLE_OVERRIDES_PATH}:`,
    );
    for (const r of withoutOverride) console.log(`  ${r.id}\t${r.name.en}`);
  }
  if (brokenTitles.length > 0) {
    console.warn(
      `\n⚠ ${brokenTitles.length} translated title(s) still contain untranslated English words ` +
        `— these will look broken in the app (e.g. "Bosiljak Marinated na gradele piletina"). ` +
        `Fix them in ${TITLE_OVERRIDES_PATH} before shipping:`,
    );
    for (const r of brokenTitles) {
      const words = findLeftoverEnglishWords(r.name.en, r.name.hr);
      console.warn(`  ${r.id}\t"${r.name.hr}"\t(leftover: ${words.join(', ')})`);
    }
  }
  console.log(`Written to ${TRANSLATED_PATH}`);
  console.log('Run `npm run merge-recipes` next.');
}

main();
