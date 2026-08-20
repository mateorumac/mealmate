import { AnimatePresence, motion } from 'framer-motion';
import { nanoid } from 'nanoid';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DEFAULT_OWNER_ONBOARDING_DATA,
  needsDislikedIngredientsStep,
  StepAllergies,
  StepBiometrics,
  StepDiet,
  StepDislikedIngredients,
  StepGoal,
  StepHealth,
  StepHousehold,
  StepName,
  StepPickiness,
  type OwnerOnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { EASE_OUT } from '../utils/motion';

const STEP_COMPONENTS = [
  StepName,
  StepDiet,
  StepAllergies,
  StepHealth,
  StepPickiness,
  StepDislikedIngredients,
  StepGoal,
  StepBiometrics,
  StepHousehold,
];

const TOTAL_STEPS = STEP_COMPONENTS.length;

/** The disliked-ingredients step only applies once the user says they're picky. */
function isStepSkipped(index: number, data: OwnerOnboardingData): boolean {
  return STEP_COMPONENTS[index] === StepDislikedIngredients && !needsDislikedIngredientsStep(data);
}

export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [data, setData] = useState<OwnerOnboardingData>(DEFAULT_OWNER_ONBOARDING_DATA);

  const update = (patch: Partial<OwnerOnboardingData>) => setData((prev) => ({ ...prev, ...patch }));

  const isNameStepInvalid = step === 0 && data.name.trim() === '';

  const goNext = () => {
    if (isNameStepInvalid) return;
    if (step === TOTAL_STEPS - 1) {
      handleFinish();
      return;
    }
    let next = step + 1;
    while (next < TOTAL_STEPS && isStepSkipped(next, data)) next++;
    if (next >= TOTAL_STEPS) {
      handleFinish();
      return;
    }
    setDirection(1);
    setStep(next);
  };

  const goBack = () => {
    if (step === 0) return;
    let prev = step - 1;
    while (prev > 0 && isStepSkipped(prev, data)) prev--;
    setDirection(-1);
    setStep(prev);
  };

  const handleFinish = () => {
    const { createProfile, setActiveProfile, deleteProfile, updateSettings, getActiveAccount } =
      useAccountStore.getState();
    const previousAccount = getActiveAccount();
    const previousActiveProfileId = previousAccount?.activeProfileId;
    const previousActiveProfile = previousAccount?.profiles.find(
      (profile) => profile.id === previousActiveProfileId,
    );

    const newProfileId = nanoid();
    createProfile({
      id: newProfileId,
      name: data.name.trim(),
      avatar: data.avatar,
      role: 'owner',
      dietaryPreference: data.dietaryPreference,
      allergies: data.allergies,
      healthConditions: data.healthConditions,
      hashimotoMode: data.hashimotoMode,
      reintroducedFoods: data.reintroducedFoods,
      pickiness: data.pickiness,
      dislikedIngredients: data.dislikedIngredients,
      nutrition: {
        goal: data.goal,
        sex: data.sex,
        age: data.age,
        heightCm: data.heightCm,
        weightKg: data.weightKg,
        activityLevel: data.activityLevel,
        dailyCalorieTarget: data.dailyCalorieTarget,
        macroTargets: previousActiveProfile?.nutrition?.macroTargets ?? { protein: 120, carbs: 220, fat: 70 },
      },
    });
    setActiveProfile(newProfileId);
    useAccountStore.setState((state) => ({
      accounts: state.accounts.map((account) =>
        account.email === previousAccount?.email ? { ...account, ownerProfileId: newProfileId } : account,
      ),
    }));

    // Clean up the blank placeholder profile created automatically at login.
    if (
      previousActiveProfile &&
      previousActiveProfile.name.trim() === '' &&
      previousActiveProfile.id !== newProfileId
    ) {
      deleteProfile(previousActiveProfile.id);
    }

    updateSettings({ numberOfPeople: data.numberOfPeople, mealsPerDay: data.mealsPerDay });

    navigate(returnTo === 'profile' ? '/app/profile' : '/swipe-intro');
  };

  const StepComponent = STEP_COMPONENTS[step];

  return (
    // `h-dvh`, not `min-h-svh`: the page itself must never grow past the viewport, so that a
    // dense step (biometrics) scrolls inside its own sheet instead of scrolling the whole page
    // and carrying the nav buttons off-screen with it — they stay anchored in the same place on
    // every step, the way they are on the steps short enough to never need to scroll at all.
    <div className="relative flex h-dvh flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      {/* The inner container carries its own side padding (rather than relying solely on
          the outer container's) so ring/scale overflow on interactive controls (avatar,
          color swatches) has room to render before hitting the step-transition's
          overflow-hidden edge. */}
      <div className="mx-auto flex w-full min-h-0 max-w-md flex-1 flex-col">
        <motion.div
          className="mb-5 flex flex-col gap-3"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="flex items-center justify-end">
            <span className="rounded-full bg-brand-forest/10 px-2.5 py-1 text-xs font-bold tabular-nums text-brand-forest">
              {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`h-2 flex-1 rounded-full transition-colors duration-300 ${
                  i <= step
                    ? 'bg-brand-forest'
                    : 'border border-brand-forest/40 bg-white/40'
                }`}
              />
            ))}
          </div>
        </motion.div>

        {/* The frosted sheet is the fix for the wizard sitting directly on the busy
            illustrated background: it gives every step one elevated, near-opaque surface to
            read against — same glass language as the welcome screen's language pill, scaled
            up to hold a form. */}
        <motion.div
          className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain rounded-[28px] border border-white/70 bg-surface/92 p-6 shadow-[0_20px_50px_-20px_rgba(15,23,42,0.3)] backdrop-blur-xl"
          initial={{ opacity: 0, y: 20, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, ease: EASE_OUT, delay: 0.1 }}
        >
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ x: direction > 0 ? 48 : -48, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: direction > 0 ? -48 : 48, opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <StepComponent data={data} update={update} />
            </motion.div>
          </AnimatePresence>
        </motion.div>

        <motion.div
          className="mt-6 flex gap-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.2 }}
        >
          {step > 0 && (
            <Button
              variant="secondary"
              size="lg"
              onClick={goBack}
              className="flex-1 border-white/70 bg-surface/85 shadow-sm backdrop-blur-sm hover:bg-surface"
            >
              {t.onboarding.back}
            </Button>
          )}
          <Button
            variant="forest"
            size="lg"
            onClick={goNext}
            disabled={isNameStepInvalid}
            className="flex-1"
          >
            {step === TOTAL_STEPS - 1 ? t.onboarding.finish : t.onboarding.next}
          </Button>
        </motion.div>
      </div>
    </div>
  );
}
