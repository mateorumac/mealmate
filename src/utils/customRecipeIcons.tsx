import {
  Beef,
  Cherry,
  ChefHat,
  Coffee,
  Croissant,
  Egg,
  Fish,
  IceCream2,
  Pizza,
  Salad,
  Sandwich,
  Soup,
  type LucideIcon,
} from 'lucide-react';

/** Icon choices for a user-added recipe (see CustomRecipe). Picked instead of a free-text
 * emoji field so every custom recipe's visual stays inside the app's one icon system — same
 * library, stroke, and weight as every other icon on the page — rather than mixing in emoji
 * glyphs, which render inconsistently across platforms and fonts. */
export const CUSTOM_RECIPE_ICONS = [
  'chef-hat',
  'soup',
  'salad',
  'sandwich',
  'pizza',
  'fish',
  'beef',
  'egg',
  'croissant',
  'cherry',
  'ice-cream',
  'coffee',
] as const;

export type CustomRecipeIconKey = (typeof CUSTOM_RECIPE_ICONS)[number];

export const DEFAULT_CUSTOM_RECIPE_ICON: CustomRecipeIconKey = 'chef-hat';

const ICON_COMPONENTS: Record<CustomRecipeIconKey, LucideIcon> = {
  'chef-hat': ChefHat,
  soup: Soup,
  salad: Salad,
  sandwich: Sandwich,
  pizza: Pizza,
  fish: Fish,
  beef: Beef,
  egg: Egg,
  croissant: Croissant,
  cherry: Cherry,
  'ice-cream': IceCream2,
  coffee: Coffee,
};

function isCustomRecipeIconKey(value: string): value is CustomRecipeIconKey {
  return (CUSTOM_RECIPE_ICONS as readonly string[]).includes(value);
}

interface CustomRecipeIconProps {
  icon: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

/** Renders a custom recipe's chosen icon, falling back to the default for legacy/unknown keys. */
export function CustomRecipeIcon({ icon, size = 24, strokeWidth = 1.75, className }: CustomRecipeIconProps) {
  const key = isCustomRecipeIconKey(icon) ? icon : DEFAULT_CUSTOM_RECIPE_ICON;
  const Icon = ICON_COMPONENTS[key];
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}
