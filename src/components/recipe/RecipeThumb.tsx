import { useState } from 'react';
import { cuisineGradient } from '../../utils/cuisineTheme';
import type { Recipe } from '../../types/recipe';

interface RecipeThumbProps {
  recipe: Recipe;
  /** Text size class for the emoji fallback, e.g. "text-3xl". */
  emojiSize?: string;
  className?: string;
}

/** Recipe visual: renders the real photo when the recipe has one, falling back to its emoji on a cuisine-themed gradient (and back to the fallback again if the photo fails to load). */
export function RecipeThumb({ recipe, emojiSize = 'text-3xl', className = '' }: RecipeThumbProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showPhoto = Boolean(recipe.imageUrl) && !imageFailed;

  return (
    <div
      className={`flex min-h-0 min-w-0 items-center justify-center overflow-hidden ${className}`}
      style={{ background: cuisineGradient(recipe.cuisine) }}
    >
      {showPhoto ? (
        <img
          src={recipe.imageUrl}
          alt=""
          draggable={false}
          onError={() => setImageFailed(true)}
          className="block h-full w-full object-cover"
        />
      ) : (
        <span className={`${emojiSize} leading-none`} aria-hidden="true">
          {recipe.emoji}
        </span>
      )}
    </div>
  );
}
