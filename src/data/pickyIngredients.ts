import type { LocalizedString } from '../types/common';

export type PickyCategory = 'vegetables' | 'fruits' | 'proteins' | 'textures' | 'spices';

export interface PickyIngredientOption {
  key: string;
  label: LocalizedString;
  category: PickyCategory;
}

export const pickyIngredients: PickyIngredientOption[] = [
  // vegetables
  { key: 'broccoli', label: { hr: 'Brokula', en: 'Broccoli' }, category: 'vegetables' },
  { key: 'cauliflower', label: { hr: 'Cvjetača', en: 'Cauliflower' }, category: 'vegetables' },
  { key: 'mushrooms', label: { hr: 'Gljive', en: 'Mushrooms' }, category: 'vegetables' },
  { key: 'onions', label: { hr: 'Luk', en: 'Onions' }, category: 'vegetables' },
  { key: 'eggplant', label: { hr: 'Patlidžan', en: 'Eggplant' }, category: 'vegetables' },
  { key: 'spinach', label: { hr: 'Špinat', en: 'Spinach' }, category: 'vegetables' },
  { key: 'bell-peppers', label: { hr: 'Paprika', en: 'Bell Peppers' }, category: 'vegetables' },
  { key: 'tomatoes', label: { hr: 'Rajčica', en: 'Tomatoes' }, category: 'vegetables' },
  { key: 'olives', label: { hr: 'Masline', en: 'Olives' }, category: 'vegetables' },
  { key: 'cabbage', label: { hr: 'Kupus', en: 'Cabbage' }, category: 'vegetables' },
  { key: 'carrots', label: { hr: 'Mrkva', en: 'Carrots' }, category: 'vegetables' },
  { key: 'zucchini', label: { hr: 'Tikvice', en: 'Zucchini' }, category: 'vegetables' },
  { key: 'celery', label: { hr: 'Celer', en: 'Celery' }, category: 'vegetables' },
  { key: 'brussels-sprouts', label: { hr: 'Prokulice', en: 'Brussels Sprouts' }, category: 'vegetables' },
  { key: 'beets', label: { hr: 'Cikla', en: 'Beets' }, category: 'vegetables' },
  { key: 'asparagus', label: { hr: 'Šparoge', en: 'Asparagus' }, category: 'vegetables' },
  { key: 'peas', label: { hr: 'Grašak', en: 'Peas' }, category: 'vegetables' },
  { key: 'corn', label: { hr: 'Kukuruz', en: 'Corn' }, category: 'vegetables' },
  { key: 'radish', label: { hr: 'Rotkvica', en: 'Radish' }, category: 'vegetables' },
  { key: 'artichoke', label: { hr: 'Artičoka', en: 'Artichoke' }, category: 'vegetables' },
  { key: 'bitter-greens', label: { hr: 'Gorko povrće', en: 'Bitter Greens' }, category: 'vegetables' },
  // fruits
  { key: 'raisins', label: { hr: 'Grožđice', en: 'Raisins' }, category: 'fruits' },
  { key: 'coconut', label: { hr: 'Kokos', en: 'Coconut' }, category: 'fruits' },
  { key: 'citrus', label: { hr: 'Agrumi', en: 'Citrus' }, category: 'fruits' },
  { key: 'bananas', label: { hr: 'Banane', en: 'Bananas' }, category: 'fruits' },
  { key: 'avocado', label: { hr: 'Avokado', en: 'Avocado' }, category: 'fruits' },
  { key: 'dried-fruit', label: { hr: 'Suho voće', en: 'Dried Fruit' }, category: 'fruits' },
  { key: 'dates', label: { hr: 'Datulje', en: 'Dates' }, category: 'fruits' },
  { key: 'figs', label: { hr: 'Smokve', en: 'Figs' }, category: 'fruits' },
  { key: 'pineapple', label: { hr: 'Ananas', en: 'Pineapple' }, category: 'fruits' },
  { key: 'mango', label: { hr: 'Mango', en: 'Mango' }, category: 'fruits' },
  { key: 'melon', label: { hr: 'Dinja', en: 'Melon' }, category: 'fruits' },
  { key: 'grapefruit', label: { hr: 'Grejp', en: 'Grapefruit' }, category: 'fruits' },
  { key: 'prunes', label: { hr: 'Suhe šljive', en: 'Prunes' }, category: 'fruits' },
  { key: 'kiwi', label: { hr: 'Kivi', en: 'Kiwi' }, category: 'fruits' },
  // proteins
  { key: 'liver', label: { hr: 'Jetra', en: 'Liver' }, category: 'proteins' },
  { key: 'fish', label: { hr: 'Riba', en: 'Fish' }, category: 'proteins' },
  { key: 'shellfish', label: { hr: 'Školjke', en: 'Shellfish' }, category: 'proteins' },
  { key: 'tofu', label: { hr: 'Tofu', en: 'Tofu' }, category: 'proteins' },
  { key: 'eggs', label: { hr: 'Jaja', en: 'Eggs' }, category: 'proteins' },
  { key: 'legumes', label: { hr: 'Mahunarke', en: 'Legumes' }, category: 'proteins' },
  { key: 'lamb', label: { hr: 'Janjetina', en: 'Lamb' }, category: 'proteins' },
  { key: 'duck', label: { hr: 'Patka', en: 'Duck' }, category: 'proteins' },
  { key: 'anchovies', label: { hr: 'Inćuni', en: 'Anchovies' }, category: 'proteins' },
  { key: 'sardines', label: { hr: 'Srdele', en: 'Sardines' }, category: 'proteins' },
  { key: 'veal', label: { hr: 'Teletina', en: 'Veal' }, category: 'proteins' },
  { key: 'blood-sausage', label: { hr: 'Krvavica', en: 'Blood Sausage' }, category: 'proteins' },
  { key: 'game-meat', label: { hr: 'Divljač', en: 'Game Meat' }, category: 'proteins' },
  // textures
  { key: 'slimy', label: { hr: 'Sluzava tekstura', en: 'Slimy Texture' }, category: 'textures' },
  { key: 'mushy', label: { hr: 'Kašasta tekstura', en: 'Mushy Texture' }, category: 'textures' },
  { key: 'crunchy-raw', label: { hr: 'Sirovo hrskavo povrće', en: 'Crunchy Raw Vegetables' }, category: 'textures' },
  { key: 'chewy', label: { hr: 'Žilava tekstura', en: 'Chewy Texture' }, category: 'textures' },
  { key: 'creamy-sauces', label: { hr: 'Kremasti umaci', en: 'Creamy Sauces' }, category: 'textures' },
  { key: 'fatty-meat', label: { hr: 'Masno meso', en: 'Fatty Meat' }, category: 'textures' },
  { key: 'gristle', label: { hr: 'Hrskavica u mesu', en: 'Gristle' }, category: 'textures' },
  { key: 'skins', label: { hr: 'Kožice voća i povrća', en: 'Fruit & Vegetable Skins' }, category: 'textures' },
  { key: 'seeds', label: { hr: 'Sjemenke i koštice', en: 'Seeds & Pits' }, category: 'textures' },
  { key: 'foamy', label: { hr: 'Pjenasta tekstura', en: 'Foamy Texture' }, category: 'textures' },
  // spices
  { key: 'spicy-heat', label: { hr: 'Ljuto', en: 'Spicy Heat' }, category: 'spices' },
  { key: 'garlic', label: { hr: 'Češnjak', en: 'Garlic' }, category: 'spices' },
  { key: 'cilantro', label: { hr: 'Korijandar', en: 'Cilantro' }, category: 'spices' },
  { key: 'strong-herbs', label: { hr: 'Jaki začini', en: 'Strong Herbs' }, category: 'spices' },
  { key: 'cumin', label: { hr: 'Kumin', en: 'Cumin' }, category: 'spices' },
  { key: 'cinnamon', label: { hr: 'Cimet', en: 'Cinnamon' }, category: 'spices' },
  { key: 'curry', label: { hr: 'Curry', en: 'Curry' }, category: 'spices' },
  { key: 'mustard', label: { hr: 'Senf', en: 'Mustard' }, category: 'spices' },
  { key: 'vinegar', label: { hr: 'Ocat', en: 'Vinegar' }, category: 'spices' },
  { key: 'strong-cheese', label: { hr: 'Jaki sirevi', en: 'Strong Cheeses' }, category: 'spices' },
  { key: 'fishy-smell', label: { hr: 'Jak riblji miris', en: 'Fishy Smell' }, category: 'spices' },
];
