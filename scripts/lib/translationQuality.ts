/**
 * Shared translation-quality check used by both translate-recipes.ts (to warn
 * as early as possible) and merge-recipes.ts (as the final gate before a
 * recipe reaches src/data/recipes.json).
 */

// Loanwords/proper nouns/dish names we deliberately keep as-is in Croatian
// titles (both hand-translated and dictionary-translated) — excluded from
// the leftover-English check below so they don't produce false positives.
const INTENTIONAL_LOANWORDS = new Set([
  'bbq', 'cajun', 'osso', 'buco', 'karahi', 'balti', 'larb', 'jade', 'buddha', 'kung', 'po',
  'neoguri', 'miso', 'portobello', 'alouette', 'azteca', 'instant', 'pot', 'sherry', 'chorizo',
  'feta', 'parmezan', 'ricotta', 'matcha', 'chia', 'quinoa', 'farro', 'fajita', 'burrito',
  'quesadilla', 'quesadille', 'enchilada', 'enchilade', 'taco', 'tacos', 'taquitos', 'gumbo',
  'jambalaya', 'panzanella', 'fattoush', 'tabbouleh', 'tabuli', 'moussaka', 'ratatouille',
  'ratatouilleom', 'frittata', 'gnocchi', 'njoki', 'risotto', 'colcannon', 'sangria', 'scampi',
  'tagliatelle', 'pilaf', 'pilav', 'couscous', 'falafel', 'hummus', 'humus',
  // Culinary loanwords that are the same (or near-identical) word in Croatian —
  // not translation bugs, just shared vocabulary.
  'pizza', 'curry', 'pesto', 'teriyaki', 'ramen', 'vegan', 'mini', 'paleo', 'turbo',
  'chimichurri', 'andouille', 'newburg', 'cherry', 'mung', 'kofta', 'poke', 'shakshuka',
  'bolognese', 'superfood', 'smoothie', 'plantain', 'wok', 'chili', 'tex', 'mex',
  'benedict', 'hollandaise', 'detox', 'tahini', 'salsa', 'kumato', 'minestrone', 'moosewood',
  'monster',
]);

/**
 * Best-effort check for a title that still reads as broken Croatian: an English
 * word from the source title (like "Marinated" or "Peanut") surviving verbatim
 * in the translated title. Not exhaustive (real Croatian words can coincide
 * with English ones), but catches the "Bosiljak Marinated na gradele piletina"
 * class of bug so it's visible in the pipeline output instead of shipping silently.
 */
export function findLeftoverEnglishWords(en: string, hr: string): string[] {
  const enWords = en.split(/\s+/).map((w) => w.replace(/[^A-Za-z]/g, ''));
  const leftovers: string[] = [];
  for (const word of enWords) {
    if (word.length <= 3 || INTENTIONAL_LOANWORDS.has(word.toLowerCase())) continue;
    if (new RegExp(`\\b${word}\\b`, 'i').test(hr)) leftovers.push(word);
  }
  return leftovers;
}
