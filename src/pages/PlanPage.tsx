import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DaySelector } from '../components/plan/DaySelector';
import { MealCard } from '../components/plan/MealCard';
import { NutritionSummary } from '../components/plan/NutritionSummary';
import { SwapSheet } from '../components/plan/SwapSheet';
import { WeeklyPlanDesktop } from '../components/plan/WeeklyPlanDesktop';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { Toast } from '../components/ui/Toast';
import { resolveHousehold, householdSignature } from '../engine/household';
import type { Household } from '../engine/household';
import { dailyCalorieTarget } from '../engine/nutritionCalculator';
import { generateWeeklyPlan, resolveHashimotoMode, resolveReintroducedFoods } from '../engine/planGenerator';
import { diagnoseHardConstraintFailure } from '../engine/recipeFilter';
import { useLocalized } from '../hooks/useLocalized';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useMergedRecipes } from '../hooks/useMergedRecipes';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { useCustomRecipeStore } from '../stores/useCustomRecipeStore';
import { useHistoryStore } from '../stores/useHistoryStore';
import { usePlanStore } from '../stores/usePlanStore';
import type { Translations } from '../i18n/translations';
import type { MealPlan, PlannedMeal } from '../types/plan';
import type { Recipe } from '../types/recipe';
import { resolveWeekStart } from '../utils/dates';

/**
 * Finds the reason a recipe fails the household's hard constraints, naming both the specific
 * reason and the household member responsible where one is determinable — shared by the
 * per-render conflict badge (`conflictFor`) and the locked-meal pre-scan toast in
 * `handleRegenerate` so both surfaces agree. Delegates the actual diagnosis to
 * `diagnoseHardConstraintFailure` (the engine's own hard-constraint gate) rather than keeping a
 * second copy of that logic here, so this can never silently diverge from what actually got the
 * recipe excluded.
 */
function findConflict(
  recipe: Recipe,
  household: Household,
  hashimotoMode: 'strict' | 'moderate' | undefined,
  reintroducedFoods: string[],
  t: Translations,
): { reason: string; profileName: string } | undefined {
  const failure = diagnoseHardConstraintFailure(recipe, household.all, hashimotoMode, reintroducedFoods);
  if (!failure) return undefined;

  switch (failure.type) {
    case 'allergen': {
      const offendingProfile = household.all.find(
        (p) => p.allergies.includes(failure.allergen) || p.intolerances.includes(failure.allergen),
      );
      return {
        reason: t.plan.conflictBadge.split(' — ')[0].replace('{allergen}', failure.allergen),
        profileName: offendingProfile?.name ?? '',
      };
    }
    case 'diet': {
      // A household-wide constraint (the most restrictive diet across everyone), not one
      // person's alone — name whichever non-omnivore profile set it, if there's one to point to.
      const dietProfile = household.all.find((p) => p.dietaryPreference !== 'omnivore');
      return { reason: t.plan.conflictDiet, profileName: dietProfile?.name ?? '' };
    }
    case 'hashimoto': {
      const hashimotoProfile = household.all.find((p) => p.healthConditions.includes('hashimoto'));
      return { reason: t.plan.conflictHashimoto, profileName: hashimotoProfile?.name ?? '' };
    }
    case 'health': {
      const conditionProfile = household.all.find((p) => p.healthConditions.includes(failure.condition));
      return { reason: t.plan.conflictHealth, profileName: conditionProfile?.name ?? '' };
    }
  }
}

/** Rebuilds a fresh plan for the same week but keeps every meal the user had locked. */
function applyLockedMeals(previous: MealPlan, fresh: MealPlan): MealPlan {
  return {
    ...fresh,
    id: previous.id,
    days: fresh.days.map((day) => {
      const previousDay = previous.days.find((d) => d.date === day.date);
      if (!previousDay) return day;
      return {
        ...day,
        meals: day.meals.map((meal) => {
          const lockedMeal = previousDay.meals.find((m) => m.mealType === meal.mealType && m.locked);
          return lockedMeal ? { ...lockedMeal } : meal;
        }),
      };
    }),
  };
}

export function PlanPage() {
  const { t } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const account = useAccountStore((state) => state.getActiveAccount());
  const activeProfile = useAccountStore((state) => state.getActiveProfile());
  const plan = usePlanStore((state) => state.getActivePlan());
  const lockMeal = usePlanStore((state) => state.lockMeal);
  const unlockMeal = usePlanStore((state) => state.unlockMeal);
  const { recipes: allRecipes, recipesById } = useMergedRecipes();

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [swapTarget, setSwapTarget] = useState<{ meal: PlannedMeal; dayDate: string } | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [regenerateOpen, setRegenerateOpen] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  // Close the household popover on an outside click/tap — it only listens while open, and checks
  // the trigger + popover's shared wrapper (profileMenuRef) so a click on the trigger button
  // itself is left to its own onClick (toggle) rather than being double-handled here.
  useEffect(() => {
    if (!profileMenuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [profileMenuOpen]);

  const household = useMemo(() => {
    if (!account) return null;
    try {
      return resolveHousehold(account);
    } catch {
      return null; // a broken owner is surfaced as "no household" rather than crashing the page
    }
  }, [account]);
  const [lockDroppedToastMessage, setLockDroppedToastMessage] = useState('');
  const [lockDroppedToastVisible, setLockDroppedToastVisible] = useState(false);
  const lockDroppedToastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (lockDroppedToastTimeoutRef.current) clearTimeout(lockDroppedToastTimeoutRef.current);
    };
  }, []);

  const today = format(new Date(), 'yyyy-MM-dd');
  const activeDate = selectedDate ?? (plan?.days.some((d) => d.date === today) ? today : plan?.days[0]?.date ?? null);
  const selectedDay = useMemo(
    () => plan?.days.find((day) => day.date === activeDate) ?? null,
    [plan, activeDate],
  );

  const handleToggleLock = (meal: PlannedMeal) => {
    if (!plan) return;
    if (meal.locked) unlockMeal(plan.id, meal.id);
    else lockMeal(plan.id, meal.id);
  };

  const handleRegenerate = () => {
    if (!account || !plan || !household) return;
    const recentRecipeIds = useHistoryStore.getState().getRecentRecipeIds(14);
    const customRecipes = useCustomRecipeStore.getState().recipes;

    // Locked-meal safety pre-scan: name any lock the current household will force generateWeeklyPlan
    // to drop, before regenerating — see Global Constraints' "Ruling (locked-meal toast)". Uses
    // the same resolveHashimotoMode/resolveReintroducedFoods generateWeeklyPlan itself derives
    // from, so this pre-scan can never disagree with what the engine actually does moments later.
    const hashimotoMode = resolveHashimotoMode(household.all);
    const reintroducedFoods = resolveReintroducedFoods(household.all);
    const droppedMeals: { name: string; reason: string; profileName: string }[] = [];
    for (const day of plan.days) {
      for (const meal of day.meals) {
        if (!meal.locked) continue;
        const recipe = recipesById.get(meal.recipeId);
        if (!recipe) continue;
        const conflict = findConflict(recipe, household, hashimotoMode, reintroducedFoods, t);
        if (conflict) {
          droppedMeals.push({ name: loc(recipe.name), reason: conflict.reason, profileName: conflict.profileName });
        }
      }
    }
    if (droppedMeals.length > 0) {
      const dropped = droppedMeals[0];
      setLockDroppedToastMessage(
        t.plan.lockDropped
          .replace('{name}', dropped.name)
          .replace('{reason}', dropped.profileName ? `${dropped.reason} — ${dropped.profileName}` : dropped.reason),
      );
      setLockDroppedToastVisible(true);
      if (lockDroppedToastTimeoutRef.current) clearTimeout(lockDroppedToastTimeoutRef.current);
      lockDroppedToastTimeoutRef.current = setTimeout(() => setLockDroppedToastVisible(false), 3500);
    }

    // Anchored to today, not the old plan.weekStartDate — regenerating mid-week should produce a
    // full fresh 7-day window starting from the day the button was pressed, not re-roll days
    // that have already elapsed.
    const weekStart = resolveWeekStart(account.settings.planStartDay, { startFromToday: true });
    const fresh = generateWeeklyPlan(household, allRecipes, recentRecipeIds, weekStart, customRecipes, plan);
    usePlanStore.getState().setPlan(applyLockedMeals(plan, fresh));
    setRegenerateOpen(false);
    // The fresh week now starts today, so drop any stale day selection (it may point past the
    // new window's end) and land back on today rather than wherever the user had scrolled to
    // pick Regenerate — the scrollable ancestor is MobileLayout/DesktopLayout's <main>, not this
    // page itself, so it's reached via the DOM rather than a prop-drilled ref.
    setSelectedDate(null);
    pageRef.current?.closest('main')?.scrollTo({ top: 0, left: 0 });
  };

  const hashimotoModeForConflicts = household ? resolveHashimotoMode(household.all) : undefined;
  const reintroducedFoodsForConflicts = household ? resolveReintroducedFoods(household.all) : [];

  function conflictFor(meal: PlannedMeal): { reason: string; profileName: string } | undefined {
    if (!household) return undefined;
    const recipe = recipesById.get(meal.recipeId);
    if (!recipe) return undefined;
    return findConflict(recipe, household, hashimotoModeForConflicts, reintroducedFoodsForConflicts, t);
  }

  if (!account || !activeProfile) return null;

  if (!plan) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="text-4xl">🍽️</span>
        <p className="text-text-secondary">{t.common.noResults}</p>
        <Button onClick={() => navigate('/swipe-intro')}>{t.swipe.generatePlan}</Button>
      </div>
    );
  }

  return (
    <div ref={pageRef} className="flex flex-col">
      <header className="sticky top-0 z-10 rounded-b-[28px] bg-surface/85 pb-2 shadow-[0_16px_32px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="flex items-center justify-between px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h1 className="font-cursive text-3xl text-text-primary">{t.plan.weeklyPlan}</h1>

          <div ref={profileMenuRef} className="relative -mr-1">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              className="flex items-center gap-1.5 rounded-full bg-surface py-1.5 pl-1.5 pr-3 shadow-sm ring-1 ring-border/70 transition-shadow hover:shadow-md"
              aria-label={t.plan.cookingFor}
            >
              <div className="flex -space-x-2">
                {(household?.all ?? []).slice(0, 4).map((profile) => (
                  <span
                    key={profile.id}
                    className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-primary-light text-base leading-none ring-2 ring-surface"
                  >
                    {profile.avatar}
                  </span>
                ))}
              </div>
              <span className="max-w-24 truncate text-sm font-semibold text-text-primary">
                {household?.owner.name}
              </span>
            </button>

            <AnimatePresence>
              {profileMenuOpen && household && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
                  className="absolute right-1 top-full z-20 mt-2 w-max max-w-56 origin-top-right rounded-2xl border border-border bg-surface p-1.5 shadow-xl"
                >
                  {household.all.map((profile) => (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setProfileMenuOpen(false)}
                      className="flex w-full items-center gap-1.5 whitespace-nowrap rounded-full py-1.5 pl-1.5 pr-3 text-left text-sm font-semibold text-text-primary transition-colors hover:bg-surface-secondary"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-base leading-none">
                        {profile.avatar}
                      </span>
                      <span className="truncate">{profile.name || '—'}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {!isDesktop && (
          <DaySelector
            dates={plan.days.map((day) => day.date)}
            selected={activeDate ?? ''}
            onSelect={setSelectedDate}
          />
        )}
      </header>

      <AnimatePresence>
        {household &&
          (plan.householdSignature === undefined || plan.householdSignature !== householdSignature(household)) && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              // Same white-card + soft-shadow + hairline-ring language as every other card on
              // this page (MealCard, NutritionSummary) — a solid tinted box read as an outlier
              // against an otherwise white-card UI, where color is always an accent (an icon
              // badge, a chip), never a whole surface fill.
              className="mx-4 mt-4 flex items-start gap-3 rounded-2xl bg-surface p-4 shadow-[0_10px_20px_-14px_rgba(15,23,42,0.35)] ring-1 ring-border/60"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-secondary-light text-brand-secondary">
                <AlertTriangle size={18} strokeWidth={2.25} />
              </span>
              <div className="min-w-0 flex-1 pt-0.5">
                <p className="text-sm font-bold text-text-primary">{t.plan.staleTitle}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-text-secondary">{t.plan.staleBody}</p>
                <Button size="sm" className="mt-3" onClick={() => setRegenerateOpen(true)}>
                  {t.plan.staleRegenerate}
                </Button>
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {isDesktop ? (
        <WeeklyPlanDesktop
          plan={plan}
          recipesById={recipesById}
          onSwap={(meal, dayDate) => setSwapTarget({ meal, dayDate })}
          onToggleLock={handleToggleLock}
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 px-4 pt-4">
            {selectedDay?.meals.map((meal, index) => (
              // Keyed by recipeId, not meal.id: a meal keeps its id across a swap and across a
              // locked carry-over, so only a slot whose recipe actually changed — freshly
              // generated or just swapped — remounts and plays the entrance; an untouched or
              // locked meal stays put with no motion at all.
              <motion.div
                key={meal.recipeId}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.32, delay: Math.min(index * 0.035, 0.21), ease: [0.16, 1, 0.3, 1] }}
              >
                <MealCard
                  meal={meal}
                  recipe={recipesById.get(meal.recipeId)}
                  onSwap={() => setSwapTarget({ meal, dayDate: selectedDay.date })}
                  onToggleLock={() => handleToggleLock(meal)}
                  conflict={conflictFor(meal)}
                />
              </motion.div>
            ))}
          </div>

          {selectedDay && (
            <div className="px-4 pt-4">
              <NutritionSummary
                meals={selectedDay.meals}
                recipes={allRecipes}
                goalCalories={household ? dailyCalorieTarget(household) || undefined : undefined}
              />
            </div>
          )}
        </>
      )}

      <div className="px-4 pb-8 pt-6">
        <Button
          variant="secondary"
          fullWidth
          className="bg-surface! shadow-sm"
          onClick={() => setRegenerateOpen(true)}
        >
          <RefreshCw size={17} strokeWidth={2.25} aria-hidden="true" />
          {t.plan.regenerate}
        </Button>
      </div>

      <SwapSheet
        isOpen={swapTarget !== null}
        onClose={() => setSwapTarget(null)}
        plan={plan}
        meal={swapTarget?.meal ?? null}
        dayDate={swapTarget?.dayDate ?? null}
      />

      <Modal
        isOpen={regenerateOpen}
        onClose={() => setRegenerateOpen(false)}
        title={t.plan.regenerateConfirm}
        icon={<RefreshCw size={22} strokeWidth={2.25} />}
        actions={
          <>
            <Button variant="secondary" className="bg-surface! shadow-sm" onClick={() => setRegenerateOpen(false)}>
              {t.plan.cancel}
            </Button>
            <Button onClick={handleRegenerate}>{t.plan.confirm}</Button>
          </>
        }
      >
        {t.plan.regenerateWarning}
      </Modal>

      <Toast message={lockDroppedToastMessage} visible={lockDroppedToastVisible} />
    </div>
  );
}
