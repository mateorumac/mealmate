import type { Allergen, LocalizedString } from '../types/common';

export interface AllergenMeta {
  emoji: string;
  color: string;
  label: LocalizedString;
}

export const allergens: Record<Allergen, AllergenMeta> = {
  gluten: { emoji: '🌾', color: '#D97706', label: { hr: 'Gluten', en: 'Gluten' } },
  dairy: { emoji: '🥛', color: '#3B82F6', label: { hr: 'Mliječni proizvodi', en: 'Dairy' } },
  nuts: { emoji: '🥜', color: '#92400E', label: { hr: 'Orašasti plodovi', en: 'Nuts' } },
  'tree-nuts': { emoji: '🌰', color: '#78350F', label: { hr: 'Lupinasto voće', en: 'Tree Nuts' } },
  eggs: { emoji: '🥚', color: '#F59E0B', label: { hr: 'Jaja', en: 'Eggs' } },
  soy: { emoji: '🫘', color: '#65A30D', label: { hr: 'Soja', en: 'Soy' } },
  shellfish: { emoji: '🦐', color: '#EF4444', label: { hr: 'Školjke', en: 'Shellfish' } },
  fish: { emoji: '🐟', color: '#0EA5E9', label: { hr: 'Riba', en: 'Fish' } },
  sesame: { emoji: '🫙', color: '#A16207', label: { hr: 'Sezam', en: 'Sesame' } },
};
