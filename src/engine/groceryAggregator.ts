import { ingredientDictionary, resolveIngredientKey } from '../data/ingredient-dictionary';
import type { GroceryCategory, Locale, LocalizedString } from '../types/common';
import type { MealPlan } from '../types/plan';
import type { Recipe } from '../types/recipe';
import { translateUnit } from '../utils/units';

/** One amount+unit line within a merged grocery item (e.g. "2 small" and "120 g" of the same ingredient). */
export interface GroceryMeasurement {
  amount: number;
  unit: string;
}

export interface GroceryItem {
  key: string;
  name: LocalizedString;
  measurements: GroceryMeasurement[];
  category: GroceryCategory;
}

export type GroceryList = Partial<Record<GroceryCategory, GroceryItem[]>>;

const DEFAULT_CATEGORY: GroceryCategory = 'pantry';

/** Plausible singular forms of an English plural word, tried in order against the dictionary
 * until one exists as a key — covers the regular pattern ("carrots" -> "carrot") and the common
 * irregular ones food data actually uses ("berries" -> "berry", "tomatoes" -> "tomato", "leaves"
 * -> "leaf"). Since "-ves" is ambiguous between the leaf/half pattern and words that just happen
 * to end in "-ve" plus an "s" (clove -> cloves), both readings are offered and only whichever one
 * is a real dictionary entry gets used. */
function singularCandidates(word: string): string[] {
  const candidates: string[] = [];
  if (word.endsWith('ies')) candidates.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('ves')) candidates.push(`${word.slice(0, -1)}`, `${word.slice(0, -3)}f`);
  if (word.endsWith('oes')) candidates.push(word.slice(0, -2));
  if (word.endsWith('s') && !word.endsWith('ss')) candidates.push(word.slice(0, -1));
  return candidates;
}

/**
 * Maps a plural ingredient-dictionary key to its singular counterpart when both exist as
 * separate entries — not just bare words ("carrots" -> "carrot", "tomatoes" -> "tomato") but the
 * last word of a multi-word key too ("bay leaves" -> "bay leaf"), so grocery items differing only
 * by grammatical number merge into one line regardless of which recipe happened to use which
 * form. Built once from the dictionary itself rather than a hand-curated list, so it grows
 * automatically as the dictionary does. A multi-word key only collapses when swapping just its
 * last word for a singular form lands on another *existing* key — "cherry tomatoes" has no
 * "cherry tomato" entry to collapse onto, so it correctly stays its own, genuinely different, line.
 */
const PLURAL_TO_SINGULAR_KEY: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const key of Object.keys(ingredientDictionary)) {
    const words = key.split(' ');
    const lastWord = words[words.length - 1];
    for (const candidate of singularCandidates(lastWord)) {
      if (candidate === lastWord) continue;
      const candidateKey = [...words.slice(0, -1), candidate].join(' ');
      if (ingredientDictionary[candidateKey]) {
        map[key] = candidateKey;
        break;
      }
    }
  }
  return map;
})();

/** Collapses a plural dictionary key onto its singular counterpart (see `PLURAL_TO_SINGULAR_KEY`),
 * or returns the key unchanged if it isn't a recognized plural. */
function collapsePlural(key: string): string {
  return PLURAL_TO_SINGULAR_KEY[key] ?? key;
}

/**
 * Maps a dictionary *translation* (lowercased) to the shortest dictionary key that produces it.
 * The dictionary deliberately holds several English phrasings for the same physical product —
 * "oats", "rolled oats", "oatmeal", and "old-fashioned oatmeal" all translate to "zobene
 * pahuljice"; "okra" and "okra cut" both translate to "bamija" — because that's fine for display,
 * but a grocery list must show those as one line, not one per phrasing. Picking the shortest key
 * per translation gives a stable, deterministic representative without hand-listing every alias.
 */
const VALUE_TO_CANONICAL_KEY: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const key of Object.keys(ingredientDictionary)) {
    const canonicalKey = collapsePlural(key);
    const value = ingredientDictionary[key].trim().toLowerCase();
    if (!map[value] || canonicalKey.length < map[value].length) {
      map[value] = canonicalKey;
    }
  }
  return map;
})();

/**
 * Words that describe how a fresh ingredient was cut, portioned, or prepared rather than a
 * different product — stripped before dictionary lookup so "garlic clove"/"garlic cloves" (their
 * own dictionary entries, phrased differently on purpose for translation) resolve to plain
 * "garlic" for merging, same as "ginger root" resolves to plain "ginger". Words that denote an
 * actually different product a shopper buys separately (powder, paste, ground, dried, juice,
 * zest, sauce, whole, ...) are deliberately left out.
 */
const MERGE_DESCRIPTOR_WORDS = new Set([
  'clove', 'cloves', 'root', 'wedge', 'wedges', 'piece', 'pieces', 'slice', 'slices', 'sliced',
  'strip', 'strips', 'half', 'halves', 'chopped', 'minced', 'grated', 'crushed', 'diced', 'peeled',
  'thinly', 'roughly', 'freshly', 'finely',
]);

/** Drops any word in `MERGE_DESCRIPTOR_WORDS` from a lowercase ingredient name, e.g. "garlic
 * cloves" -> "garlic". Punctuation is stripped to plain spaces first (recipe data is free text —
 * "Bacon, cut into strips" would otherwise keep "cloves," glued to its comma and never match the
 * word list). Returns the name unchanged if stripping would remove every word. */
function stripMergeDescriptors(lowerName: string): string {
  const kept = lowerName
    .replace(/[^a-z0-9-]+/g, ' ')
    .split(/\s+/)
    .filter((word) => word && !MERGE_DESCRIPTOR_WORDS.has(word));
  const result = kept.join(' ').trim();
  return result || lowerName;
}

/** Canonical grouping key for an ingredient, based on its English name (the one consistent
 * source across recipes) rather than the locale-specific display name — so "mrkva"/"mrkve" or
 * "carrot"/"carrots" merge into a single grocery item no matter which locale the list is shown
 * in. Resolves through the same dictionary matching `translateIngredient` uses (direct match,
 * then stripped-parenthetical, then longest substring key) after first stripping preparation
 * descriptors, so "squeezed lemon", "Lemon, cut into wedges", and "garlic cloves" all collapse
 * onto their base ingredient instead of each becoming their own line — and any other dictionary
 * entries that merely *translate* to the same word (see `VALUE_TO_CANONICAL_KEY`) fold together
 * too. Falls back to the raw name unchanged when nothing matches. */
function canonicalIngredientKey(englishName: string): string {
  const lower = englishName.trim().toLowerCase();
  const resolvedKey = resolveIngredientKey(stripMergeDescriptors(lower)) ?? resolveIngredientKey(lower);
  if (!resolvedKey) return lower;
  const singularKey = collapsePlural(resolvedKey);
  const value = ingredientDictionary[singularKey].trim().toLowerCase();
  return VALUE_TO_CANONICAL_KEY[value] ?? singularKey;
}

/**
 * Unit vocabulary used across recipe data, grouped into the three shapes a shopper actually
 * cares about: how many pieces, how much it weighs, how much it measures by volume. Units within
 * a group get converted to that group's base unit (via the multiplier) so they can be summed
 * into one line instead of listed side by side. A size adjective ("1 medium", "2 small") is just
 * a count of one piece each here — a shopping list doesn't need to track produce size.
 * Units with no sensible common ground (bunches, leaves, cloves-as-a-recipe-fraction, "to taste",
 * "servings") are left alone and stay as their own separate measurement.
 */
const COUNT_UNITS = new Set([
  '',
  'kom',
  'komad',
  'komada',
  'piece',
  'pieces',
  'small',
  'medium',
  'large',
  'small size',
  'medium size',
  'large size',
  'clove',
  'cloves',
]);

const MASS_UNITS: Record<string, number> = {
  g: 1,
  gr: 1,
  gram: 1,
  grams: 1,
  kg: 1000,
  kgs: 1000,
  kilogram: 1000,
  kilograms: 1000,
  oz: 28.35,
  ounce: 28.35,
  ounces: 28.35,
  lb: 453.6,
  lbs: 453.6,
  pound: 453.6,
  pounds: 453.6,
};

const VOLUME_UNITS: Record<string, number> = {
  ml: 1,
  milliliter: 1,
  milliliters: 1,
  l: 1000,
  liter: 1000,
  liters: 1000,
  tsp: 5,
  tsps: 5,
  teaspoon: 5,
  teaspoons: 5,
  // Croatian spoon measurements — "žličica" (little spoon) is a teaspoon, "žlica"/"žlice"
  // (spoon/spoons) is a tablespoon, both known, fixed ml quantities like their English counterparts.
  žličica: 5,
  žličice: 5,
  tbsp: 15,
  tbsps: 15,
  tablespoon: 15,
  tablespoons: 15,
  žlica: 15,
  žlice: 15,
  cup: 240,
  cups: 240,
  pt: 473,
  pts: 473,
  pint: 473,
  pints: 473,
  gallon: 3785,
  gallons: 3785,
};

/**
 * Grams for one typical serving of a recognized food whose recipes sometimes give an amount as a
 * bare "servings" count rather than a weight. Converting those to grams lets them merge with any
 * gram amounts of the same ingredient found elsewhere, instead of showing an unhelpful "4
 * servings" on a shopping list. Matched by keyword against the ingredient's English name; these
 * are standard reference portions (USDA-style single-serving sizes, e.g. 1 oz cheese, 1 tbsp oil,
 * 3-4 oz cooked protein), not a precise per-recipe figure — a shopping list needs "buy enough",
 * not lab precision. Deliberately excludes salt, pepper, and other to-taste seasonings/garnishes:
 * those have no meaningful fixed weight, and inventing one would misrepresent the list rather than
 * clarify it — they're left as their own "servings" line instead.
 */
const STAPLE_SERVING_GRAMS: [pattern: RegExp, grams: number][] = [
  // Grains & starches (dry weight, standard single-serving reference)
  [/\brice\b/, 75],
  [/\bpasta\b/, 85],
  [/\bpotato/, 150],
  [/\boats?\b/, 40],
  // Proteins (cooked, standard 3-4oz reference)
  [/chicken breast/, 170],
  [/\bsalmon\b/, 150],
  [/\btuna\b/, 150],
  [/\btilapia\b/, 150],
  [/\bprawns?\b|\bshrimp\b/, 100],
  [/\boctopus\b/, 150],
  [/\bchorizo\b|\bsausages?\b/, 80],
  [/\bbacon\b/, 30],
  [/\bbeans?\b|\bchickpeas?\b|\blentils?\b/, 130],
  // Cheeses (standard 1oz/28g reference)
  [/\bparmesan\b|\bparmigiano\b|\bgrana padano\b/, 28],
  [/\bmozzarella\b/, 28],
  [/\bromano\b|\bpecorino\b/, 28],
  [/\bcheddar\b/, 28],
  [/\bfeta\b/, 28],
  [/\bricotta\b/, 28],
  [/\bcotija\b/, 28],
  [/monterey jack/, 28],
  [/\bcheeses?\b/, 28],
  // Dairy
  [/\bcream\b/, 30],
  [/\bmilk\b/, 240],
  // Oils (standard 1 tbsp reference)
  [/\boils?\b|\bevoo\b/, 14],
  // Leafy greens & salad (typical per-serving weight used in a dish)
  [/\blettuce\b/, 40],
  [/\bspinach\b/, 40],
  [/\barugula\b|\brocket\b/, 40],
  [/\bkale\b/, 40],
  [/\bcabbages?\b/, 40],
  [/mustard greens/, 40],
  [/\bsalads?\b/, 40],
  // Nuts & seeds (standard ~1oz/20g reference)
  [/\balmonds?\b|\bwalnuts?\b|\bpeanuts?\b|sesame seeds?|sunflower seeds?/, 20],
  // Sauces, dips & condiments (standard 2 tbsp reference)
  [/\bsalsa\b|\bguacamole\b|\bpesto\b|\bmayonnaise\b|hot sauce|\bdressings?\b|marinade|\bgravy\b|fish sauce|nuoc cham/, 30],
  [/\bsauces?\b/, 30],
  // Bread & tortillas
  [/tortilla/, 30],
  [/bread ?crumbs?/, 15],
  // Fruit (small berries eaten by the handful)
  [/berr(y|ies)\b/, 50],
  // Fresh herbs (a garnish-sized handful)
  [/\bparsley\b|\bcilantro\b|\bbasil\b|\bmint\b|\bdill\b|\bthyme\b|\brosemary\b|\boregano\b|\bchives\b|\btarragon\b|\bsage\b|\bcoriander\b/, 4],
  // Water — recipes sometimes give it as a bare "servings" count; 1 cup reference
  [/\bwater\b/, 240],
  // To-taste seasonings — no fixed weight really exists, but merging a rough pinch/dash
  // reference is more useful on a shopping list than several stray "X servings" lines.
  // Bell pepper/pepperoni/pepperoncini are checked first since they're different foods, not
  // the spice — otherwise they'd wrongly match the bare "pepper" pattern right after them.
  // None of these has a trailing \b: it fails to match the plural ("peppers" has no boundary
  // between "r" and "s", both word characters) — same trap "onion" vs "onions" had before.
  [/\bbell pepper/, 120],
  [/pepperoni/, 5],
  [/pepperoncini/, 10],
  [/\bsalt/, 2],
  [/\bpepper/, 1],
];

/** Grams for one typical piece of a produce item whose recipes sometimes count it ("2 lemons",
 * "3 cloves garlic") and sometimes measure it by weight or volume ("30 ml lemon juice", "10 ml
 * garlic"). Converting the count to grams lets it merge with those other lines instead of sitting
 * next to them as its own "kom" line. Order matters — more specific patterns (e.g. "clove") are
 * checked before the bare ingredient name they belong to (e.g. "garlic"). */
const PIECE_WEIGHT_GRAMS: [pattern: RegExp, grams: number][] = [
  [/clove/, 5],
  [/\bgarlic\b/, 5],
  [/\blemon/, 100],
  [/\blime/, 70],
  [/\bavocado/, 200],
  [/\bbanana/, 120],
  [/\bshallot/, 25],
  [/\bscallion|\bgreen onion/, 15],
  [/\bonion/, 150],
  [/\bcarrot/, 60],
  [/\btomato/, 120],
  [/\bbell pepper|\bpaprika/, 120],
  [/\bchili|\bchile|\bjalape/, 15],
  [/\begg/, 50],
  [/chicken breast/, 170],
  [/\bbutter\b/, 113],
  // Checked before the bare "pepper" pattern below — otherwise these would wrongly inherit the
  // 1g black-pepper-spice reference just because their name contains "pepper" as a substring.
  [/pepperoni/, 5],
  [/pepperoncini/, 10],
  // Bare pepper spice — checked after "bell pepper"/pepperoni/pepperoncini above so those win
  // first. No trailing \b: a closing boundary right after "pepper" fails to match the plural
  // "peppers" (no boundary between "r" and "s", both word characters) — same trap "onion" vs
  // "onions" had before.
  [/\bpepper/, 1],
  [/\bwater\b/, 240],
];

/** Grams for a one-inch piece of a produce item measured by length ("2 inch ginger", "1 inch
 * piece of ginger") rather than weight — the only common case in the data is ginger, so this
 * stays a single rough reference rather than a full table. */
const INCH_WEIGHT_GRAMS: [pattern: RegExp, gramsPerInch: number][] = [[/\bginger\b/, 15]];

/** Grams for one standard can of a few ingredients recipes sometimes count as cans instead of
 * weighing ("0.5 can tomatoes", "1 can chickpeas"). A "large can" doubles this; a bare "can" or
 * "small can" uses it as-is — can sizes vary in reality, but this is enough to combine with a
 * gram amount of the same ingredient instead of leaving it as its own "0.5 limenki" line. */
const CAN_GRAMS: [pattern: RegExp, grams: number][] = [
  [/tomato/, 400],
  [/bean/, 400],
  [/chickpea/, 400],
  [/\bcorn\b/, 350],
  [/coconut milk/, 400],
  [/pumpkin/, 400],
  [/\bwater\b/, 400],
];

/** Grams for one typical retail package/bag of a few ingredients recipes sometimes count that
 * way instead of weighing ("0.5 package spinach"). Rough reference, same spirit as `CAN_GRAMS`. */
const PACKAGE_GRAMS: [pattern: RegExp, grams: number][] = [
  [/spinach/, 280],
  [/\bkale\b/, 200],
  [/arugula|rocket|rikola/, 140],
  [/mixed greens|salad greens|spring mix/, 140],
  [/\btofu\b/, 400],
  [/mushroom/, 230],
];

/** Grams for one standard bunch of a few leafy/herb ingredients recipes sometimes count that way
 * ("1 bunch kale", "0.5 large bunch parsley"). A "large bunch" is scaled up and a "small bunch"
 * scaled down, same spirit as `CAN_GRAMS`'s can-size handling. */
const BUNCH_GRAMS: [pattern: RegExp, grams: number][] = [
  [/\bparsley\b/, 60],
  [/\bcilantro\b|\bcoriander\b/, 60],
  [/\bdill\b/, 30],
  [/\bmint\b/, 30],
  [/\bscallion|\bgreen onion/, 85],
  [/\bkale\b/, 200],
  [/spinach|arugula|rocket|\bchard\b/, 200],
  [/\bbasil\b/, 30],
];

/** Grams for one single leaf of a recognized leafy ingredient ("4 kale leaves"). */
const LEAF_GRAMS: [pattern: RegExp, grams: number][] = [
  [/\bkale\b/, 15],
  [/\blettuce\b/, 10],
  [/\bcabbage\b/, 25],
  [/\bchard\b/, 15],
  [/\bmint\b/, 0.2],
  [/\bbasil\b/, 0.5],
];

/** Looks up `englishName` against a regex → grams table, returning the first match's grams or
 * null if nothing matches. Shared by every reference-weight table below (staples, pieces, cans,
 * packages, ...) since they all follow the same "keyword against the English name" shape. */
function lookupGrams(table: [pattern: RegExp, grams: number][], englishName: string): number | null {
  const name = englishName.toLowerCase();
  for (const [pattern, grams] of table) {
    if (pattern.test(name)) return grams;
  }
  return null;
}

/** Grams for one serving of a recognized staple (rice, pasta, potatoes, ...), or null if the
 * ingredient isn't one we have a reference weight for. */
function stapleServingGrams(englishName: string): number | null {
  return lookupGrams(STAPLE_SERVING_GRAMS, englishName);
}

/** Grams for one typical piece of a recognized produce item (a clove of garlic, a lemon, ...),
 * or null if the ingredient isn't one we have a reference weight for. */
function pieceWeightGrams(englishName: string): number | null {
  return lookupGrams(PIECE_WEIGHT_GRAMS, englishName);
}

/** Grams for a one-inch piece of a recognized produce item (ginger, ...), or null if the
 * ingredient isn't one we have a reference weight for. */
function inchWeightGrams(englishName: string): number | null {
  return lookupGrams(INCH_WEIGHT_GRAMS, englishName);
}

/** Grams for one can of a recognized canned good, scaled up for a "large can", or null if the
 * ingredient isn't one we have a reference weight for. */
function canWeightGrams(englishName: string, rawUnit: string): number | null {
  const grams = lookupGrams(CAN_GRAMS, englishName);
  if (grams === null) return null;
  return rawUnit.startsWith('large') ? grams * 2 : grams;
}

/** Grams for one retail package of a recognized ingredient, or null if the ingredient isn't one
 * we have a reference weight for. */
function packageWeightGrams(englishName: string): number | null {
  return lookupGrams(PACKAGE_GRAMS, englishName);
}

/** Grams for one bunch of a recognized ingredient, scaled up for a "large bunch" and down for a
 * "small bunch", or null if the ingredient isn't one we have a reference weight for. */
function bunchWeightGrams(englishName: string, rawUnit: string): number | null {
  const grams = lookupGrams(BUNCH_GRAMS, englishName);
  if (grams === null) return null;
  if (rawUnit.startsWith('large')) return grams * 1.5;
  if (rawUnit.startsWith('small')) return grams * 0.5;
  return grams;
}

/** Grams for one leaf of a recognized ingredient, or null if the ingredient isn't one we have a
 * reference weight for. */
function leafWeightGrams(englishName: string): number | null {
  return lookupGrams(LEAF_GRAMS, englishName);
}

const CAN_UNITS = new Set(['can', 'cans', 'large can', 'small can']);
const PACKAGE_UNITS = new Set(['pkg', 'package', 'packages', 'packets']);
const BUNCH_UNITS = new Set(['bunch', 'bunches', 'veza', 'large bunch', 'small bunch']);
const LEAF_UNITS = new Set(['leaf', 'leaves', 'large leaves', 'large leaf', 'small leaves', 'small leaf']);

/**
 * Grams to merge one recipe line's count/servings/inch/can/package/bunch/leaf amount into,
 * or null when there's no reference weight for this ingredient — in which case it's left as its
 * own measurement, same as any other unrecognized unit. `isServingsUnit`/`isCountUnit` are passed
 * in since the caller already computed them from the normalized unit.
 */
function resolveGramsPerUnit(
  englishName: string,
  rawUnit: string,
  isServingsUnit: boolean,
  isCountUnit: boolean,
): number | null {
  if (isServingsUnit) return stapleServingGrams(englishName) ?? pieceWeightGrams(englishName);
  if (isCountUnit) return pieceWeightGrams(englishName);
  if (rawUnit === 'inch') return inchWeightGrams(englishName);
  if (CAN_UNITS.has(rawUnit)) return canWeightGrams(englishName, rawUnit);
  if (PACKAGE_UNITS.has(rawUnit)) return packageWeightGrams(englishName);
  if (BUNCH_UNITS.has(rawUnit)) return bunchWeightGrams(englishName, rawUnit);
  if (LEAF_UNITS.has(rawUnit)) return leafWeightGrams(englishName);
  return null;
}

/** Maps a raw unit to a common unit it can be summed under, or null if it doesn't convert. */
function normalizeUnit(rawUnit: string): { unit: string; factor: number } | null {
  const unit = rawUnit.trim().toLowerCase();
  if (COUNT_UNITS.has(unit)) return { unit: 'kom', factor: 1 };
  if (unit in MASS_UNITS) return { unit: 'g', factor: MASS_UNITS[unit] };
  if (unit in VOLUME_UNITS) return { unit: 'ml', factor: VOLUME_UNITS[unit] };
  return null;
}

/**
 * Grocery categories that are conventionally shopped for by volume rather than weight (oils,
 * drinks) — everything else (dairy, produce, meat, ...) defaults to weight, matching how a
 * shopping list is normally read even when the underlying recipe data mixed g and ml.
 */
const VOLUME_PREFERRED_CATEGORIES = new Set<GroceryCategory>(['oils', 'beverages']);

/** Rough grams-per-millilitre density used only to combine a g measurement and an ml measurement
 * of the *same* ingredient into one line — not a precise conversion, just enough to avoid showing
 * "400 g, 800 ml" as two separate lines for one product. Oils are noticeably less dense than
 * water; everything else (dairy, sauces, produce) is close enough to water's 1 g/ml to treat as 1. */
const DENSITY_G_PER_ML: Partial<Record<GroceryCategory, number>> = {
  oils: 0.92,
};
const DEFAULT_DENSITY_G_PER_ML = 1;

/**
 * If an item ended up with both a weight (g) and a volume (ml) measurement — recipes disagree on
 * how they measure the same ingredient (e.g. Greek yogurt as "400 g" in one recipe, "800 ml" in
 * another) — folds them into a single measurement using the category's preferred unit, instead of
 * showing the shopper two numbers for what is really one product to buy.
 */
function combineWeightAndVolume(item: GroceryItem): void {
  const gIndex = item.measurements.findIndex((m) => m.unit === 'g');
  const mlIndex = item.measurements.findIndex((m) => m.unit === 'ml');
  if (gIndex === -1 || mlIndex === -1) return;

  const density = DENSITY_G_PER_ML[item.category] ?? DEFAULT_DENSITY_G_PER_ML;
  const grams = item.measurements[gIndex].amount;
  const milliliters = item.measurements[mlIndex].amount;

  const combined: GroceryMeasurement = VOLUME_PREFERRED_CATEGORIES.has(item.category)
    ? { amount: milliliters + grams / density, unit: 'ml' }
    : { amount: grams + milliliters * density, unit: 'g' };

  item.measurements = [
    combined,
    ...item.measurements.filter((_, index) => index !== gIndex && index !== mlIndex),
  ];
}

/** Capitalizes just the first letter, using that language's own casing rules (e.g. "avokado" -> "Avokado"). */
function capitalize(text: string, locale: Locale): string {
  if (!text) return text;
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/** Capitalizes both translations of an ingredient's name, each with its own language's casing rules. */
function capitalizeName(name: LocalizedString): LocalizedString {
  return { hr: capitalize(name.hr, 'hr'), en: capitalize(name.en, 'en') };
}

/** Rounds up to the nearest `step` — never down, so a shopper always buys at least what the
 * amount calls for (e.g. "2.7" reads as "3" at a 0.5 step, not "2.5"). A tiny epsilon absorbs
 * floating-point noise (e.g. an amount that's really exactly 3 but lands on 2.9999999999) so it
 * doesn't round up to the next step it doesn't need. A final rounding pass cleans up the float
 * noise the multiply/divide can itself introduce (e.g. 1.2999999999999998 instead of 1.3). */
function roundUpTo(amount: number, step: number): number {
  const EPSILON = 1e-9;
  const rounded = Math.ceil(amount / step - EPSILON) * step;
  return Math.round(rounded * 1e6) / 1e6;
}

/** Grams/millilitres large enough to read more naturally as kilograms/litres — e.g. "1.3 kg"
 * instead of "1257.5 g". Below this a shopping list reads better in the smaller unit. */
const LARGE_UNIT_THRESHOLD = 1000;
const LARGE_UNIT: Record<string, string> = { g: 'kg', ml: 'l' };

/** Converts a gram/millilitre amount to kilograms/litres once it crosses the threshold where
 * that reads better on a shopping list, rounding up to the nearest 0.1 of the larger unit (finer
 * than the 0.5 step small amounts use, since 0.5 kg/l is a needlessly coarse jump). Amounts below
 * the threshold, or in any other unit, pass through unchanged. */
function toDisplayUnit(amount: number, unit: string): GroceryMeasurement {
  const largeUnit = amount >= LARGE_UNIT_THRESHOLD ? LARGE_UNIT[unit] : undefined;
  if (!largeUnit) return { amount, unit };
  return { amount: roundUpTo(amount / 1000, 0.1), unit: largeUnit };
}

/** "3 g" — rounds up to the nearest 0.5 (or, past 1000 g/ml, converts to kg/l and rounds to the
 * nearest 0.1) and omits a blank unit. */
export function formatMeasurement({ amount, unit }: GroceryMeasurement, locale: Locale): string {
  const { amount: displayAmount, unit: displayUnit } = toDisplayUnit(amount, unit);
  const rounded =
    displayUnit === unit ? roundUpTo(displayAmount, 0.5) : displayAmount; // already rounded by toDisplayUnit
  const translatedUnit = translateUnit(displayUnit, rounded, locale);
  return translatedUnit.trim() ? `${rounded} ${translatedUnit}` : `${rounded}`;
}

/** Joins every measurement line for an item into one display string, e.g. "2 small, 1 medium". */
export function formatMeasurements(measurements: GroceryMeasurement[], locale: Locale): string {
  return measurements.map((m) => formatMeasurement(m, locale)).join(', ');
}

/**
 * Builds a shopping list from a meal plan: scales each recipe's ingredients to the meal's
 * serving count, then merges lines for the same ingredient. Recipes source ingredient names
 * inconsistently ("avocado", "avocados", "hass avocado", ...), so ingredients are grouped by
 * their normalized *displayed* name rather than the raw English source name — that's what the
 * shopper actually compares. Units that describe the same kind of quantity (piece counts and
 * size adjectives like "medium"; weight in g/kg/oz/lb; volume in ml/l/tsp/Tbsp/cup) are converted
 * onto one shared unit and summed into a single measurement, so "1 medium" and "2 kom" of the
 * same ingredient become one "3 kom" line. Units with no common ground with anything else (a
 * bunch, a recipe's "servings", "to taste") stay as their own separate measurement rather than
 * being forced into a number that would misrepresent the ingredient. Groups by category and sorts
 * alphabetically by the displayed name within each category.
 */
export function aggregateGroceries(
  plan: MealPlan,
  recipes: Recipe[],
  numberOfPeople: number,
  locale: Locale,
): GroceryList {
  const merged = new Map<string, GroceryItem>();

  for (const day of plan.days) {
    for (const meal of day.meals) {
      const recipe = recipes.find((r) => r.id === meal.recipeId);
      if (!recipe) continue;
      const servings = meal.servings || numberOfPeople;
      const scale = servings / recipe.servings;

      for (const ingredient of recipe.ingredients) {
        const nameKey = canonicalIngredientKey(ingredient.name.en);
        const category = ingredient.category ?? DEFAULT_CATEGORY;
        const scaledAmount = ingredient.amount * scale;

        const rawUnit = ingredient.unit.trim().toLowerCase();
        const isServingsUnit = rawUnit === 'serving' || rawUnit === 'servings';
        const normalized = normalizeUnit(ingredient.unit);
        const isCountUnit = normalized?.unit === 'kom';

        // A count/servings/inch/can/package/bunch/leaf amount converts to grams only when we
        // have a reference weight for this specific ingredient (a clove of garlic, a serving of
        // rice, a bunch of kale, ...) — otherwise it's left as-is below, same as any other
        // unrecognized unit.
        const gramsPerUnit = resolveGramsPerUnit(ingredient.name.en, rawUnit, isServingsUnit, isCountUnit);

        let mergeUnit: string;
        let mergeAmount: number;
        let displayUnit: string;
        if (gramsPerUnit !== null) {
          mergeUnit = 'g';
          mergeAmount = scaledAmount * gramsPerUnit;
          displayUnit = 'g';
        } else if (isServingsUnit) {
          // Recipes spell this unit as either "serving" or "servings" depending on the amount
          // they happened to write it with. Both mean the same thing, so always merge under the
          // singular form — translateUnit pluralizes correctly either way at render time, once
          // per the item's final summed amount rather than per source recipe.
          mergeUnit = 'serving';
          mergeAmount = scaledAmount;
          displayUnit = 'serving';
        } else {
          mergeUnit = normalized ? normalized.unit : rawUnit;
          mergeAmount = normalized ? scaledAmount * normalized.factor : scaledAmount;
          displayUnit = normalized ? normalized.unit : ingredient.unit;
        }

        let item = merged.get(nameKey);
        if (!item) {
          item = { key: nameKey, name: capitalizeName(ingredient.name), measurements: [], category };
          merged.set(nameKey, item);
        }

        const existingMeasurement = item.measurements.find((m) => {
          const existingNormalized = normalizeUnit(m.unit);
          const existingMergeUnit = existingNormalized ? existingNormalized.unit : m.unit.trim().toLowerCase();
          return existingMergeUnit === mergeUnit;
        });
        if (existingMeasurement) {
          existingMeasurement.amount += mergeAmount;
          existingMeasurement.unit = displayUnit;
        } else {
          item.measurements.push({ amount: mergeAmount, unit: displayUnit });
        }
      }
    }
  }

  const groceryList: GroceryList = {};
  for (const item of merged.values()) {
    combineWeightAndVolume(item);
    const bucket = groceryList[item.category] ?? [];
    bucket.push(item);
    groceryList[item.category] = bucket;
  }

  for (const items of Object.values(groceryList)) {
    items?.sort((a, b) => a.name[locale].localeCompare(b.name[locale]));
  }

  return groceryList;
}
