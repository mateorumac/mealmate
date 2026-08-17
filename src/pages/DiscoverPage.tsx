import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { RecipeThumb } from '../components/recipe/RecipeThumb';
import { SwipeStack } from '../components/swipe/SwipeStack';
import type { SwipeDirection } from '../components/swipe/SwipeCard';
import { allRecipes } from '../data/allRecipes';
import { filterRecipes } from '../engine/recipeFilter';
import { useLocalized } from '../hooks/useLocalized';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { cuisineLabel } from '../utils/cuisineTheme';
import type { Profile } from '../types/account';
import type { Recipe } from '../types/recipe';

type Tab = 'discover' | 'favorites';

/** Shuffles in place using Fisher-Yates. */
function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Recipes the profile is still eligible for and hasn't swiped on yet, in random order. */
function buildDiscoverQueue(profile: Profile | null): Recipe[] {
  if (!profile) return [];
  const seenIds = new Set(profile.swipeHistory.map((entry) => entry.recipeId));
  const hashimotoMode =
    profile.healthConditions.includes('hashimoto') ? profile.hashimotoMode : undefined;
  const candidates = filterRecipes(
    allRecipes,
    [profile],
    new Set(),
    hashimotoMode,
    profile.reintroducedFoods ?? [],
  ).filter((recipe) => !seenIds.has(recipe.id));
  return shuffle(candidates);
}

export function DiscoverPage() {
  const { t, locale } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();
  const location = useLocation();
  const profile = useAccountStore((state) => state.getActiveProfile());

  const [tab, setTab] = useState<Tab>('discover');
  const [queue] = useState<Recipe[]>(() => buildDiscoverQueue(profile));

  const handleDecision = (recipe: Recipe, direction: SwipeDirection) => {
    const liked = direction === 'like';
    const { getActiveProfile, updateProfile } = useAccountStore.getState();
    const current = getActiveProfile();
    if (!current) return;

    const swipeHistory = [
      ...current.swipeHistory,
      { recipeId: recipe.id, liked, timestamp: new Date().toISOString() },
    ];
    const likedRecipeIds = liked
      ? [...new Set([...current.likedRecipeIds, recipe.id])]
      : current.likedRecipeIds;
    const dislikedRecipeIds = !liked
      ? [...new Set([...current.dislikedRecipeIds, recipe.id])]
      : current.dislikedRecipeIds;
    const cuisinePreferences = liked
      ? [...new Set([...current.cuisinePreferences, recipe.cuisine])]
      : current.cuisinePreferences;
    const flavorPreferences = liked
      ? [...new Set([...current.flavorPreferences, ...recipe.flavorProfile])]
      : current.flavorPreferences;

    updateProfile(current.id, {
      swipeHistory,
      likedRecipeIds,
      dislikedRecipeIds,
      cuisinePreferences,
      flavorPreferences,
    });
  };

  const favoriteRecipes = useMemo(() => {
    if (!profile) return [];
    return profile.likedRecipeIds
      .map((id) => allRecipes.find((recipe) => recipe.id === id))
      .filter((recipe): recipe is Recipe => Boolean(recipe));
  }, [profile]);

  if (!profile) return null;

  const swipedTotal = profile.swipeHistory.length;
  const likedTotal = profile.likedRecipeIds.length;
  const skippedTotal = swipedTotal - likedTotal;

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 border-b border-border bg-surface px-4 py-3">
        <div className="mx-auto flex w-full max-w-md gap-2">
          <button
            type="button"
            onClick={() => setTab('discover')}
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === 'discover'
                ? 'bg-brand-primary-light text-brand-primary'
                : 'text-text-secondary hover:bg-surface-secondary'
            }`}
          >
            {t.nav.discover}
          </button>
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`flex-1 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
              tab === 'favorites'
                ? 'bg-brand-primary-light text-brand-primary'
                : 'text-text-secondary hover:bg-surface-secondary'
            }`}
          >
            {t.swipe.favorites}
          </button>
        </div>
      </header>

      {tab === 'discover' ? (
        <div className="mx-auto mt-auto flex w-full max-w-md flex-col items-center gap-6 px-6 pb-6 pt-8">
          {queue.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="text-4xl">🎉</span>
              <p className="text-base font-semibold text-text-primary">{t.swipe.allDiscovered}</p>
            </div>
          ) : (
            <SwipeStack recipes={queue} onDecision={handleDecision} />
          )}

          <p className="text-center text-sm text-text-secondary">
            {t.swipe.discoveredStats}: {swipedTotal} · 👍 {likedTotal} {t.swipe.liked} · 👎{' '}
            {skippedTotal} {t.swipe.skipped}
          </p>
        </div>
      ) : (
        <div className="mt-auto px-4 pb-6 pt-6">
          {favoriteRecipes.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <span className="text-4xl">💔</span>
              <p className="text-sm text-text-secondary">{t.swipe.noFavorites}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {favoriteRecipes.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => navigate(`/recipe/${recipe.id}`, { state: { backgroundLocation: location } })}
                  className="flex flex-col items-start gap-2 rounded-2xl bg-surface p-3 text-left shadow-sm transition-shadow hover:shadow-md"
                >
                  <RecipeThumb
                    recipe={recipe}
                    emojiSize="text-3xl"
                    className="aspect-square w-full rounded-xl"
                  />
                  <span className="line-clamp-2 text-sm font-semibold text-text-primary">
                    {loc(recipe.name)}
                  </span>
                  <span className="rounded-full bg-surface-secondary px-2.5 py-1 text-xs font-medium text-text-secondary">
                    {cuisineLabel(recipe.cuisine, locale)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
