import { Clock, Compass, Heart, PartyPopper, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AddRecipeSheet } from '../components/recipe/AddRecipeSheet';
import { RecipeThumb } from '../components/recipe/RecipeThumb';
import { Button } from '../components/ui/Button';
import { SectionLabel } from '../components/ui/SectionLabel';
import { SwipeStack } from '../components/swipe/SwipeStack';
import type { SwipeDirection } from '../components/swipe/SwipeCard';
import { allRecipes } from '../data/allRecipes';
import { filterRecipes } from '../engine/recipeFilter';
import { useLocalized } from '../hooks/useLocalized';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { useCustomRecipeStore } from '../stores/useCustomRecipeStore';
import { CustomRecipeIcon } from '../utils/customRecipeIcons';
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
  const [swipedCount, setSwipedCount] = useState(0);
  const [pendingDirection, setPendingDirection] = useState<SwipeDirection | null>(null);
  const [isAddRecipeOpen, setIsAddRecipeOpen] = useState(false);

  // Selects the raw array (a stable reference across renders unless it actually changes) and
  // filters in a memo below — calling state.getForProfile() directly inside the selector would
  // return a new array identity every render and trip React's infinite-loop guard.
  const allCustomRecipes = useCustomRecipeStore((state) => state.recipes);
  const addCustomRecipe = useCustomRecipeStore((state) => state.addRecipe);

  const hasCards = swipedCount < queue.length;

  const requestSwipe = (direction: SwipeDirection) => {
    if (pendingDirection || !hasCards) return;
    setPendingDirection(direction);
  };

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
    setSwipedCount((count) => count + 1);
  };

  const customRecipes = useMemo(() => {
    if (!profile) return [];
    return allCustomRecipes.filter((recipe) => recipe.profileId === profile.id);
  }, [allCustomRecipes, profile]);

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
    // h-full (not min-h-svh): MobileLayout's <main> already reserves the bottom-nav's height via
    // its own padding-bottom, so 100% of this flex parent's content box is exactly the visible
    // area above the nav. Sizing to that instead of the full viewport is what lets the discover
    // tab below fit its card and buttons without ever needing a scroll.
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Calms the app-wide decorative background (see base.css) behind this page's content —
          the illustration is tuned for the welcome screen's near-empty canvas and reads as too
          busy once the frosted header and card grid sit on top of it. */}
      <div className="absolute inset-0 -z-10 bg-surface-secondary/75" />

      <header className="shrink-0 rounded-b-[28px] bg-surface/85 pb-3 shadow-[0_16px_32px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="mx-auto w-full max-w-md px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between gap-3">
            <h1 className="font-cursive text-3xl text-text-primary">{t.swipe.discoverTitle}</h1>

            {tab === 'discover' && (
              <div className="flex shrink-0 items-center gap-2 rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-bold text-text-secondary">
                <span className="inline-flex items-center gap-1" title={t.swipe.discoveredStats}>
                  <Compass size={13} aria-hidden="true" />
                  {swipedTotal}
                </span>
                <span className="h-3 w-px bg-border" aria-hidden="true" />
                <span className="inline-flex items-center gap-1 text-brand-primary">
                  <Heart size={13} fill="currentColor" aria-hidden="true" />
                  {likedTotal}
                </span>
                <span className="inline-flex items-center gap-1 text-text-tertiary">
                  <X size={13} aria-hidden="true" />
                  {skippedTotal}
                </span>
              </div>
            )}
          </div>

          <div className="mt-3 flex gap-1 rounded-full bg-surface-secondary p-1">
            <button
              type="button"
              onClick={() => setTab('discover')}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                tab === 'discover'
                  ? 'bg-surface text-brand-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {t.nav.discover}
            </button>
            <button
              type="button"
              onClick={() => setTab('favorites')}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                tab === 'favorites'
                  ? 'bg-surface text-brand-primary shadow-sm'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {t.swipe.favorites}
            </button>
          </div>
        </div>
      </header>

      {tab === 'discover' ? (
        <div className="mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col items-center px-4 pt-4">
          <div className="w-full min-h-0 max-w-sm flex-1">
            <SwipeStack
              recipes={queue}
              onDecision={handleDecision}
              pendingDirection={pendingDirection}
              onSwipeConsumed={() => setPendingDirection(null)}
              emptyState={
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-[28px] border-2 border-dashed border-border px-8 text-center">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary-light text-brand-primary">
                    <PartyPopper size={30} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <p className="text-base font-semibold text-text-primary">{t.swipe.allDiscovered}</p>
                </div>
              }
            />
          </div>

          {/* mt-8/pb-6 (was mt-6/pb-8, same 3.5rem total) shifts this row 0.5rem down without
              touching the card: the card area above is flex-1 and fills whatever's left over
              from pt/mt/this-row's-own-height/pb, so growing mt while shrinking pb by the same
              amount moves the row without changing that leftover (the card's size) at all — it
              only eats into the fixed gap below, landing 0.5rem closer to the bottom nav. */}
          <div className="mt-8 flex shrink-0 items-center gap-7 pb-6">
            <button
              type="button"
              onClick={() => requestSwipe('dislike')}
              disabled={!hasCards || pendingDirection !== null}
              aria-label={t.swipe.nope}
              className="flex h-16 w-16 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-[0_10px_24px_-10px_rgba(15,23,42,0.35)] transition-transform hover:scale-105 hover:text-danger active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            >
              <X size={28} strokeWidth={2.25} />
            </button>
            <button
              type="button"
              onClick={() => requestSwipe('like')}
              disabled={!hasCards || pendingDirection !== null}
              aria-label={t.swipe.yum}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary text-white shadow-[0_14px_28px_-10px_rgba(45,159,111,0.6)] transition-transform hover:scale-105 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
            >
              <Heart size={26} strokeWidth={2} fill="currentColor" />
            </button>
          </div>
        </div>
      ) : (
        <div className="relative mx-auto flex w-full max-w-md flex-1 min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-24 pt-6">
          {customRecipes.length === 0 && favoriteRecipes.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-border px-8 py-16 text-center">
              <span className="text-5xl" aria-hidden="true">
                💔
              </span>
              <p className="text-sm text-text-secondary">{t.swipe.noFavorites}</p>
              <Button size="sm" onClick={() => setTab('discover')} className="mt-1">
                {t.nav.discover}
              </Button>
            </div>
          ) : (
            <>
              {customRecipes.length > 0 && (
                <>
                  <SectionLabel>
                    {t.swipe.myRecipes} ({customRecipes.length})
                  </SectionLabel>
                  <div className="grid grid-cols-2 gap-3">
                    {customRecipes.map((recipe) => {
                      const totalTime = recipe.prepTime + recipe.cookTime;
                      return (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() =>
                            navigate(`/recipe/${recipe.id}`, {
                              state: { backgroundLocation: location },
                            })
                          }
                          className="group flex flex-col gap-2.5 rounded-2xl bg-surface p-3 text-left shadow-sm ring-1 ring-black/[0.03] transition-all hover:-translate-y-0.5 hover:shadow-lg"
                        >
                          <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-xl bg-brand-primary-light text-brand-primary transition-transform duration-300 group-hover:scale-[1.03]">
                            <CustomRecipeIcon icon={recipe.icon} size={32} strokeWidth={1.75} />
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <span className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-text-primary">
                              {recipe.name}
                            </span>
                            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                              <Clock size={11} className="text-sky-500" aria-hidden="true" />
                              {totalTime} {t.plan.minutes}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {favoriteRecipes.length > 0 && (
                <>
                  <SectionLabel>
                    {t.swipe.favorites} ({favoriteRecipes.length})
                  </SectionLabel>
                  <div className="grid grid-cols-2 gap-3">
                    {favoriteRecipes.map((recipe) => {
                      const totalTime = recipe.prepTime + recipe.cookTime;
                      return (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() =>
                            navigate(`/recipe/${recipe.id}`, {
                              state: { backgroundLocation: location },
                            })
                          }
                          className="group flex flex-col gap-2.5 rounded-2xl bg-surface p-3 text-left shadow-sm ring-1 ring-black/[0.03] transition-all hover:-translate-y-0.5 hover:shadow-lg"
                        >
                          <div className="relative">
                            <RecipeThumb
                              recipe={recipe}
                              emojiSize="text-3xl"
                              className="aspect-square w-full rounded-xl transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            {/* Cuisine moves onto the photo (same badge SwipeCard uses) so the text
                                block below only ever holds one line of meta — that's what keeps every
                                card in the grid the same height regardless of name or cuisine length. */}
                            <span className="absolute bottom-2 left-2 max-w-[65%] truncate rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-text-primary shadow-sm backdrop-blur-sm">
                              {cuisineLabel(recipe.cuisine, locale)}
                            </span>
                            <span className="absolute right-2 top-2 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/90 text-brand-primary shadow-sm backdrop-blur-sm">
                              <Heart size={14} fill="currentColor" aria-hidden="true" />
                            </span>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            {/* min-h reserves 2 lines up front, so a short one-line title doesn't
                                leave its card shorter than a neighbor with a two-line title. */}
                            <span className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-text-primary">
                              {loc(recipe.name)}
                            </span>
                            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                              <Clock size={11} className="text-sky-500" aria-hidden="true" />
                              {totalTime} {t.plan.minutes}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* fixed within the tab's scroll container, not the grid, so it stays put while the
              lists above it scroll — pb-24 on the container reserves room so it never covers
              the last row of favorites. */}
          <button
            type="button"
            onClick={() => setIsAddRecipeOpen(true)}
            aria-label={t.swipe.addRecipe}
            className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-[max(1.5rem,calc((100vw-28rem)/2+1.5rem))] flex h-14 w-14 items-center justify-center rounded-full bg-brand-primary text-white shadow-[0_14px_28px_-10px_rgba(45,159,111,0.6)] transition-transform hover:scale-105 active:scale-95"
          >
            <Plus size={26} strokeWidth={2.25} />
          </button>
        </div>
      )}

      <AddRecipeSheet
        isOpen={isAddRecipeOpen}
        onClose={() => setIsAddRecipeOpen(false)}
        onSave={(recipe) => {
          addCustomRecipe(profile.id, recipe);
          setIsAddRecipeOpen(false);
        }}
      />
    </div>
  );
}
