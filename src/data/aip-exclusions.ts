/**
 * Autoimmune Protocol (AIP) exclusion patterns.
 *
 * Each category is a list of regexes tested against a lowercased ingredient
 * name. A match on ANY pattern in ANY category disqualifies a recipe from
 * being AIP-compatible — see `checkAipCompatibility`.
 */

export const AIP_GRAINS = [
  /\bwheat\b/,
  /\bflour\b/,
  /\bbread\b/,
  /\bpasta\b/,
  /\bnoodle/,
  /\brice\b/,
  /\boat/,
  /\bbarley\b/,
  /\brye\b/,
  /\bcorn\b/,
  /\bcornmeal\b/,
  /\bcornstarch\b/,
  /\bpolenta\b/,
  /\bquinoa\b/,
  /\bbulgur\b/,
  /\bcouscous\b/,
  /\bsemolina\b/,
  /\bmillet\b/,
  /\bbuckwheat\b/,
  /\bcracker/,
  /\btortilla\b/,
  /\bcereal\b/,
];

export const AIP_DAIRY = [
  /\bmilk\b/,
  /\bcream\b/,
  /\bbutter\b/,
  /\bchees/,
  /\byog(h)?urt\b/,
  /\bwhey\b/,
  /\bcasein\b/,
  /\bghee\b/,
  /\bkefir\b/,
  /\bsour cream\b/,
  /\bcustard\b/,
];

export const AIP_EGGS = [/\begg/];

export const AIP_NUTS_SEEDS = [
  /\balmond/,
  /\bcashew/,
  /\bwalnut/,
  /\bpecan/,
  /\bpistachio/,
  /\bhazelnut/,
  /\bmacadamia/,
  /\bbrazil nut/,
  /\bpine nut/,
  /\bpeanut/,
  /\bchia\b/,
  /\bflax/,
  /\bsunflower seed/,
  /\bpumpkin seed/,
  /\bsesame\b/,
  /\btahini\b/,
  /\bnut butter\b/,
];

export const AIP_SEED_SPICES = [
  /\bcumin\b/,
  /\bcoriander\b/,
  /\bmustard seed/,
  /\bfennel seed/,
  /\bfenugreek\b/,
  /\bnutmeg\b/,
  /\banise\b/,
  /\bcaraway\b/,
  /\bblack pepper\b/,
  /\bwhite pepper\b/,
  /\bpeppercorn/,
];

export const AIP_LEGUMES = [
  /\bbean/,
  /\blentil/,
  /\bchickpea/,
  /\bpea\b/,
  /\bpeas\b/,
  /\bsoy/,
  /\btofu\b/,
  /\btempeh\b/,
  /\bedamame\b/,
  /\bpeanut/,
];

export const AIP_NIGHTSHADES = [
  /\btomato/,
  /\bpepper\b/,
  /\bbell pepper/,
  /\bpaprika\b/,
  /\bcayenne\b/,
  /\bchili\b/,
  /\bchile\b/,
  /\bjalape[nñ]o/,
  /\beggplant\b/,
  /\baubergine\b/,
  /\bpotato\b/,
  /\bgoji\b/,
];

export const AIP_REFINED_SUGAR = [
  /\bsugar\b/,
  /\bcorn syrup\b/,
  /\bchocolate\b/,
  /\bcocoa\b/,
  /\bcandy\b/,
];

export const AIP_ALCOHOL_COFFEE = [
  /\bwine\b/,
  /\bbeer\b/,
  /\brum\b/,
  /\bvodka\b/,
  /\bwhiskey\b/,
  /\bbrandy\b/,
  /\bliqueur\b/,
  /\bcoffee\b/,
  /\bespresso\b/,
];

export const AIP_EXCLUSION_CATEGORIES: Record<string, RegExp[]> = {
  grains: AIP_GRAINS,
  dairy: AIP_DAIRY,
  eggs: AIP_EGGS,
  nutsSeeds: AIP_NUTS_SEEDS,
  seedSpices: AIP_SEED_SPICES,
  legumes: AIP_LEGUMES,
  nightshades: AIP_NIGHTSHADES,
  refinedSugar: AIP_REFINED_SUGAR,
  alcoholCoffee: AIP_ALCOHOL_COFFEE,
};

const ALL_PATTERNS: RegExp[] = Object.values(AIP_EXCLUSION_CATEGORIES).flat();

/**
 * Tests a single ingredient name against every AIP exclusion pattern.
 * Returns the category it violated, or null if it's AIP-clean.
 */
export function findAipViolation(ingredientName: string): string | null {
  const name = ingredientName.toLowerCase();
  for (const [category, patterns] of Object.entries(AIP_EXCLUSION_CATEGORIES)) {
    if (patterns.some((pattern) => pattern.test(name))) {
      return category;
    }
  }
  return null;
}

/**
 * A recipe is AIP-compatible only if every one of its ingredient names is
 * clean of ALL exclusion categories. Strict by design: any single match
 * disqualifies the whole recipe.
 */
export function checkAipCompatibility(ingredientNames: string[]): boolean {
  return ingredientNames.every((name) => {
    const lower = name.toLowerCase();
    return !ALL_PATTERNS.some((pattern) => pattern.test(lower));
  });
}

/** Returns the subset of nightshade ingredient names present in a list. */
export function findNightshadeIngredients(ingredientNames: string[]): string[] {
  return ingredientNames.filter((name) => {
    const lower = name.toLowerCase();
    return AIP_NIGHTSHADES.some((pattern) => pattern.test(lower));
  });
}
