import type { LocalizedString } from '../types/common';

export interface SubstitutionOption {
  key: string;
  label: LocalizedString;
}

/** Maps a base ingredient key to a short list of common substitutes. */
export const substitutions: Record<string, SubstitutionOption[]> = {
  butter: [
    { key: 'olive-oil', label: { hr: 'Maslinovo ulje', en: 'Olive Oil' } },
    { key: 'coconut-oil', label: { hr: 'Kokosovo ulje', en: 'Coconut Oil' } },
    { key: 'margarine', label: { hr: 'Margarin', en: 'Margarine' } },
  ],
  'cow-milk': [
    { key: 'almond-milk', label: { hr: 'Bademovo mlijeko', en: 'Almond Milk' } },
    { key: 'oat-milk', label: { hr: 'Zobeno mlijeko', en: 'Oat Milk' } },
    { key: 'soy-milk', label: { hr: 'Sojino mlijeko', en: 'Soy Milk' } },
  ],
  'wheat-flour': [
    { key: 'almond-flour', label: { hr: 'Bademovo brašno', en: 'Almond Flour' } },
    { key: 'gluten-free-flour', label: { hr: 'Brašno bez glutena', en: 'Gluten-Free Flour' } },
    { key: 'oat-flour', label: { hr: 'Zobeno brašno', en: 'Oat Flour' } },
  ],
  sugar: [
    { key: 'honey', label: { hr: 'Med', en: 'Honey' } },
    { key: 'maple-syrup', label: { hr: 'Javorov sirup', en: 'Maple Syrup' } },
    { key: 'stevia', label: { hr: 'Stevija', en: 'Stevia' } },
  ],
  eggs: [
    { key: 'flax-egg', label: { hr: 'Lanena "jaja"', en: 'Flax Egg' } },
    { key: 'applesauce', label: { hr: 'Pire od jabuka', en: 'Applesauce' } },
  ],
  'soy-sauce': [
    { key: 'tamari', label: { hr: 'Tamari', en: 'Tamari' } },
    { key: 'coconut-aminos', label: { hr: 'Kokosov amino umak', en: 'Coconut Aminos' } },
  ],
  'sour-cream': [
    { key: 'greek-yogurt', label: { hr: 'Grčki jogurt', en: 'Greek Yogurt' } },
    { key: 'cashew-cream', label: { hr: 'Krema od indijskih oraščića', en: 'Cashew Cream' } },
  ],
  parmesan: [
    { key: 'nutritional-yeast', label: { hr: 'Nutritivni kvasac', en: 'Nutritional Yeast' } },
    { key: 'pecorino', label: { hr: 'Pecorino', en: 'Pecorino' } },
  ],
  'peanut-butter': [
    { key: 'almond-butter', label: { hr: 'Bademov maslac', en: 'Almond Butter' } },
    { key: 'sunflower-seed-butter', label: { hr: 'Maslac od sjemenki suncokreta', en: 'Sunflower Seed Butter' } },
  ],
  rice: [
    { key: 'cauliflower-rice', label: { hr: 'Riža od cvjetače', en: 'Cauliflower Rice' } },
    { key: 'quinoa', label: { hr: 'Kvinoja', en: 'Quinoa' } },
    { key: 'bulgur', label: { hr: 'Bulgur', en: 'Bulgur' } },
  ],
};
