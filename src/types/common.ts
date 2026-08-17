export type Locale = 'hr' | 'en';

export type LocalizedString = { hr: string; en: string };

export type Allergen =
  | 'gluten'
  | 'dairy'
  | 'nuts'
  | 'tree-nuts'
  | 'eggs'
  | 'soy'
  | 'shellfish'
  | 'fish'
  | 'sesame';

export type Cuisine =
  | 'mediterranean'
  | 'croatian'
  | 'italian'
  | 'asian'
  | 'mexican'
  | 'american'
  | 'middle-eastern'
  | 'indian'
  | 'french'
  | 'international';

export type DietaryPreference =
  | 'omnivore'
  | 'vegetarian'
  | 'vegan'
  | 'pescatarian'
  | 'keto'
  | 'paleo';

export type HealthCondition =
  | 'hashimoto'
  | 'diabetes'
  | 'hypertension'
  | 'high-cholesterol'
  | 'celiac'
  | 'ibs'
  | 'gout'
  | 'kidney-disease';

export type HashimotoMode = 'strict' | 'moderate';

export type Goal =
  | 'lose-weight'
  | 'maintain'
  | 'gain-muscle'
  | 'eat-healthier'
  | 'save-time'
  | 'unsure';

export type FlavorProfile =
  | 'savory'
  | 'sweet'
  | 'spicy'
  | 'umami'
  | 'fresh'
  | 'rich'
  | 'light';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type GroceryCategory =
  | 'produce'
  | 'dairy'
  | 'meat'
  | 'seafood'
  | 'pantry'
  | 'frozen'
  | 'bakery'
  | 'spices'
  | 'oils'
  | 'beverages';

export type Pickiness = 'normal' | 'picky' | 'very-picky';

export type Sex = 'male' | 'female' | 'other';

/** Multiplier tiers used to estimate TDEE from BMR (sedentary through active). */
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';
