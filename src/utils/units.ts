import type { Locale } from '../types/common';

/**
 * Ingredient units (Ingredient.unit) are a plain string, not a LocalizedString like
 * name/description/steps — they come straight from Spoonacular in English (Tbsp, tsp,
 * clove, medium, ...). This translates them for display so a Croatian-locale user doesn't
 * see a Croatian ingredient name next to an English unit (e.g. "2 Tbsp maslinovo ulje").
 *
 * Applied at render time, not baked into recipe data, because pluralization depends on the
 * live scaled amount (servings adjustment), not a fixed number.
 */

interface PluralForms {
  one: string;
  few: string;
  many: string;
}

type UnitTranslation = PluralForms | string;

type Gender = 'm' | 'f' | 'n';

/** Croatian noun-plural category for a (possibly non-integer) quantity, per the standard
 * Slavic one/few/many rule. Non-integer amounts (e.g. 1.5) always use the "many" (genitive
 * plural) form, matching how these read naturally in Croatian. */
function pluralCategory(amount: number): 'one' | 'few' | 'many' {
  const abs = Math.abs(amount);
  if (!Number.isInteger(abs)) return 'many';
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return 'one';
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) return 'few';
  return 'many';
}

/** Every distinct spelling/abbreviation found in recipe data, mapped to a shared concept key.
 * An empty string means "filler word, drop it" (e.g. "size" in "medium size", "of" in stray
 * garbage data). Concept keys are looked up in CONCEPT_FORMS below. */
const WORD_TO_CONCEPT: Record<string, string> = {
  tbsp: 'tbsp', tbsps: 'tbsp', tb: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  cup: 'cup', cups: 'cup',
  g: 'g', gr: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kgs: 'kg', kilogram: 'kg', kilograms: 'kg', kilo: 'kg',
  ml: 'ml', mls: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  clove: 'clove', cloves: 'clove',
  slice: 'slice', slices: 'slice',
  small: 'small', medium: 'medium', large: 'large', extra: 'extra', jumbo: 'jumbo',
  piece: 'piece', pieces: 'piece',
  can: 'can', cans: 'can',
  jar: 'jar',
  container: 'container',
  pinch: 'pinch', pinches: 'pinch',
  dash: 'dash', dashes: 'dash',
  head: 'head', heads: 'head',
  handful: 'handful', handfuls: 'handful',
  stalk: 'stalk', stalks: 'stalk', rib: 'stalk', ribs: 'stalk',
  bunch: 'bunch', bunches: 'bunch',
  sprig: 'sprig', sprigs: 'sprig',
  serving: 'serving', servings: 'serving',
  inch: 'inch', inches: 'inch',
  box: 'box',
  bag: 'bag',
  drop: 'drop', drops: 'drop',
  strip: 'strip', strips: 'strip',
  leaf: 'leaf', leaves: 'leaf',
  stick: 'stick', sticks: 'stick',
  loaf: 'loaf',
  gallon: 'gallon', gallons: 'gallon',
  pt: 'pint', pts: 'pint', pint: 'pint', pints: 'pint',
  pkt: 'package', pkg: 'package', packets: 'package', package: 'package', packages: 'package',
  sheet: 'sheet', sheets: 'sheet',
  scoop: 'scoop',
  cube: 'cube', cubes: 'cube',
  link: 'link', links: 'link',
  fillet: 'fillet', fillets: 'fillet',
  // filler words dropped entirely
  size: '', of: '', fl: '',
};

const CONCEPT_FORMS: Record<string, UnitTranslation> = {
  tbsp: { one: 'žlica', few: 'žlice', many: 'žlica' },
  tsp: { one: 'žličica', few: 'žličice', many: 'žličica' },
  cup: { one: 'šalica', few: 'šalice', many: 'šalica' },
  g: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  oz: 'oz',
  lb: 'lb',
  clove: { one: 'češanj', few: 'češnja', many: 'češnjeva' },
  slice: { one: 'kriška', few: 'kriške', many: 'kriški' },
  small: 'malo',
  medium: 'srednje',
  large: 'veliko',
  extra: 'extra',
  jumbo: 'jumbo',
  piece: { one: 'komad', few: 'komada', many: 'komada' },
  can: { one: 'limenka', few: 'limenke', many: 'limenki' },
  jar: { one: 'staklenka', few: 'staklenke', many: 'staklenki' },
  container: { one: 'posuda', few: 'posude', many: 'posuda' },
  pinch: { one: 'prstohvat', few: 'prstohvata', many: 'prstohvata' },
  dash: { one: 'kap', few: 'kapi', many: 'kapi' },
  head: { one: 'glavica', few: 'glavice', many: 'glavica' },
  handful: { one: 'šaka', few: 'šake', many: 'šaka' },
  stalk: { one: 'stabljika', few: 'stabljike', many: 'stabljika' },
  bunch: { one: 'vezica', few: 'vezice', many: 'vezica' },
  sprig: { one: 'grančica', few: 'grančice', many: 'grančica' },
  serving: { one: 'porcija', few: 'porcije', many: 'porcija' },
  inch: { one: 'col', few: 'cola', many: 'cola' },
  box: { one: 'kutija', few: 'kutije', many: 'kutija' },
  bag: { one: 'vrećica', few: 'vrećice', many: 'vrećica' },
  drop: { one: 'kap', few: 'kapi', many: 'kapi' },
  strip: { one: 'traka', few: 'trake', many: 'traka' },
  leaf: { one: 'list', few: 'lista', many: 'listova' },
  stick: { one: 'štapić', few: 'štapića', many: 'štapića' },
  loaf: { one: 'štruca', few: 'štruce', many: 'štruca' },
  gallon: { one: 'galon', few: 'galona', many: 'galona' },
  pint: { one: 'pinta', few: 'pinte', many: 'pinti' },
  package: { one: 'pakiranje', few: 'pakiranja', many: 'pakiranja' },
  sheet: { one: 'list', few: 'lista', many: 'listova' },
  scoop: { one: 'mjerica', few: 'mjerice', many: 'mjerica' },
  cube: { one: 'kocka', few: 'kocke', many: 'kocki' },
  link: { one: 'kobasica', few: 'kobasice', many: 'kobasica' },
  fillet: 'file',
};

/**
 * Grammatical gender of each noun concept's Croatian translation, used only to pick the
 * matching form of a preceding size adjective ("small"/"medium"/"large" — see
 * `SIZE_ADJECTIVE_FORMS`). Croatian adjectives agree with the noun they modify, so "large bunch"
 * must render as "velika vezica" (feminine, matching "vezica") rather than the fixed neuter
 * "veliko vezica" a gender-blind translation would produce. Concepts not listed here (g, ml, kom,
 * ...) never appear after a size word in practice, so they're left out.
 */
const CONCEPT_GENDER: Partial<Record<string, Gender>> = {
  tbsp: 'f', tsp: 'f', cup: 'f',
  clove: 'm', slice: 'f', piece: 'm',
  can: 'f', jar: 'f', container: 'f',
  pinch: 'm', dash: 'f', head: 'f', handful: 'f', stalk: 'f', bunch: 'f', sprig: 'f',
  serving: 'f', box: 'f', bag: 'f', drop: 'f', strip: 'f',
  leaf: 'm', stick: 'm', loaf: 'f', package: 'n', sheet: 'm', scoop: 'f', cube: 'f', link: 'f',
  inch: 'm', gallon: 'm', pint: 'f', fillet: 'm',
};

/** Gender- and number-specific forms of each size adjective — it has to agree with its noun on
 * both, e.g. "2 vezice" (few, feminine) takes "male vezice", not the singular "mala vezice" nor
 * the masculine "mali vezice". "extra"/"jumbo" are invariant loanwords, so only
 * "small"/"medium"/"large" need this. Croatian's genitive plural ("many", 5+) drops the gender
 * distinction entirely — "velikih" covers all three — same as most Croatian adjectives. The
 * neuter "one" form doubles as the default when a size word has no recognized noun after it
 * (matches the previous gender-blind translation). */
const SIZE_ADJECTIVE_FORMS: Partial<Record<string, Record<Gender, PluralForms>>> = {
  small: {
    m: { one: 'mali', few: 'mali', many: 'malih' },
    f: { one: 'mala', few: 'male', many: 'malih' },
    n: { one: 'malo', few: 'mala', many: 'malih' },
  },
  medium: {
    m: { one: 'srednji', few: 'srednji', many: 'srednjih' },
    f: { one: 'srednja', few: 'srednje', many: 'srednjih' },
    n: { one: 'srednje', few: 'srednja', many: 'srednjih' },
  },
  large: {
    m: { one: 'veliki', few: 'veliki', many: 'velikih' },
    f: { one: 'velika', few: 'velike', many: 'velikih' },
    n: { one: 'veliko', few: 'velika', many: 'velikih' },
  },
};

/** Units already stored in Croatian by the hand-written recipes (croatian-recipes.ts / the
 * starter set) — left exactly as-is rather than run through the English-word dictionary. */
const PASSTHROUGH_UNITS = new Set([
  'žlica', 'žlice', 'žličica', 'veza', 'po ukusu', 'listova', 'grančica', 'kriške', 'prstohvat',
  'kom', 'komad', 'komada',
]);

function translateWord(word: string, amount: number): string | null {
  const concept = WORD_TO_CONCEPT[word.toLowerCase()];
  if (concept === undefined) return null; // unrecognized — caller keeps the original word
  if (concept === '') return ''; // filler word — drop it
  const forms = CONCEPT_FORMS[concept];
  return typeof forms === 'string' ? forms : forms[pluralCategory(amount)];
}

/**
 * Translates an ingredient unit for display. English locale (or an already-blank unit)
 * passes through unchanged. Unrecognized words are left as-is rather than dropped, so an
 * un-mapped unit degrades to "looks English" instead of disappearing.
 */
/** English plural override for a concept whose canonical stored unit is its singular form (see
 * `groceryAggregator`'s "serving"/"servings" merge, which always stores the singular "serving" so
 * both spellings sum into one line) — English still needs "3 servings", not "3 serving". Empty
 * for every other concept since kom/g/ml/... are spelled the same regardless of amount. */
const EN_PLURAL: Partial<Record<string, string>> = { serving: 'servings' };

export function translateUnit(rawUnit: string, amount: number, locale: Locale): string {
  const trimmed = rawUnit.trim();
  if (!trimmed) return trimmed;

  if (locale !== 'hr') {
    const plural = EN_PLURAL[trimmed.toLowerCase()];
    return plural && amount !== 1 ? plural : trimmed;
  }

  const lower = trimmed.toLowerCase();
  if (PASSTHROUGH_UNITS.has(lower)) return trimmed;

  // "12-inch" (pan/loaf size) -> "12-colni" — handled separately since it's a number+unit
  // token rather than a standalone unit word.
  const dimensionMatch = lower.match(/^(\d+)-inch$/);
  if (dimensionMatch) return `${dimensionMatch[1]}-colni`;

  const tokens = trimmed.replace(/\./g, '').split(/\s+/).filter(Boolean);
  const translated = tokens
    .map((token, index) => {
      const concept = WORD_TO_CONCEPT[token.toLowerCase()];
      const sizeForms = concept ? SIZE_ADJECTIVE_FORMS[concept] : undefined;
      if (sizeForms) {
        const nextConcept = WORD_TO_CONCEPT[(tokens[index + 1] ?? '').toLowerCase()];
        const gender = (nextConcept && CONCEPT_GENDER[nextConcept]) || 'n';
        return sizeForms[gender][pluralCategory(amount)];
      }
      return translateWord(token, amount) ?? token;
    })
    .filter((token) => token !== '');

  return translated.length > 0 ? translated.join(' ') : trimmed;
}
