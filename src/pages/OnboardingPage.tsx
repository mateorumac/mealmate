import { AnimatePresence, motion } from 'framer-motion';
import { nanoid } from 'nanoid';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  DEFAULT_ONBOARDING_DATA,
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
  type OnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';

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
function isStepSkipped(index: number, data: OnboardingData): boolean {
  return STEP_COMPONENTS[index] === StepDislikedIngredients && !needsDislikedIngredientsStep(data);
}

export function OnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: string } | null)?.returnTo;
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [data, setData] = useState<OnboardingData>(DEFAULT_ONBOARDING_DATA);

  const update = (patch: Partial<OnboardingData>) => setData((prev) => ({ ...prev, ...patch }));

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
      dietaryPreference: data.dietaryPreference,
      allergies: data.allergies,
      healthConditions: data.healthConditions,
      hashimotoMode: data.hashimotoMode,
      reintroducedFoods: data.reintroducedFoods,
      pickiness: data.pickiness,
      dislikedIngredients: data.dislikedIngredients,
      goal: data.goal,
      sex: data.sex,
      age: data.age,
      heightCm: data.heightCm,
      weightKg: data.weightKg,
      activityLevel: data.activityLevel,
      dailyCalorieTarget: data.dailyCalorieTarget,
    });
    setActiveProfile(newProfileId);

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
    <div className="flex min-h-svh flex-col px-3 py-6">
      {/* The inner container carries its own side padding (rather than relying solely on
          the outer container's) so ring/scale overflow on interactive controls (avatar,
          color swatches) has room to render before hitting the step-transition's
          overflow-hidden edge. */}
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-5">
        <div className="mb-8 flex flex-col gap-3">
          <div className="flex items-center justify-end">
            <span className="rounded-full bg-brand-primary-light px-2.5 py-1 text-xs font-bold tabular-nums text-brand-primary">
              {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                  i <= step ? 'bg-brand-primary' : 'bg-surface-secondary'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ x: direction > 0 ? 60 : -60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: direction > 0 ? -60 : 60, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
            >
              <StepComponent data={data} update={update} />
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-8 flex gap-3">
          {step > 0 && (
            <Button variant="secondary" size="lg" onClick={goBack} className="flex-1">
              {t.onboarding.back}
            </Button>
          )}
          <Button size="lg" onClick={goNext} disabled={isNameStepInvalid} className="flex-1">
            {step === TOTAL_STEPS - 1 ? t.onboarding.finish : t.onboarding.next}
          </Button>
        </div>
      </div>
    </div>
  );
}
