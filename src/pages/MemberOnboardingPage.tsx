import { AnimatePresence, motion } from 'framer-motion';
import { nanoid } from 'nanoid';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DEFAULT_MEMBER_ONBOARDING_DATA,
  needsDislikedIngredientsStep,
  StepAllergies,
  StepDiet,
  StepDislikedIngredients,
  StepHealth,
  StepName,
  StepPickiness,
  type MemberOnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { EASE_OUT } from '../utils/motion';

const STEP_COMPONENTS = [StepName, StepDiet, StepAllergies, StepHealth, StepPickiness, StepDislikedIngredients];

const TOTAL_STEPS = STEP_COMPONENTS.length;

function isStepSkipped(index: number, data: MemberOnboardingData): boolean {
  return STEP_COMPONENTS[index] === StepDislikedIngredients && !needsDislikedIngredientsStep(data);
}

export function MemberOnboardingPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const [data, setData] = useState<MemberOnboardingData>(DEFAULT_MEMBER_ONBOARDING_DATA);

  const update = (patch: Partial<MemberOnboardingData>) => setData((prev) => ({ ...prev, ...patch }));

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
    const { createProfile, getActiveAccount, updateSettings } = useAccountStore.getState();
    const newProfileId = nanoid();
    createProfile({
      id: newProfileId,
      name: data.name.trim(),
      avatar: data.avatar,
      role: 'member',
      dietaryPreference: data.dietaryPreference,
      allergies: data.allergies,
      healthConditions: data.healthConditions,
      hashimotoMode: data.hashimotoMode,
      reintroducedFoods: data.reintroducedFoods,
      pickiness: data.pickiness,
      dislikedIngredients: data.dislikedIngredients,
      // No `nutrition` — createDefaultProfile()'s member shape already omits it, and this task
      // must not add one (see types/account.ts#Profile.nutrition).
    });

    // numberOfPeople defaults to profiles.length on each household change but stays
    // user-overridable — only ever bumped *up* to cover the new member, never forced down, so an
    // owner who already raised it for a non-profiled child (etc.) never gets overridden.
    const account = getActiveAccount();
    if (account) {
      updateSettings({ numberOfPeople: Math.max(account.settings.numberOfPeople, account.profiles.length) });
    }

    navigate('/app/profile');
  };

  const StepComponent = STEP_COMPONENTS[step];

  return (
    <div className="relative flex h-dvh flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="mx-auto flex w-full min-h-0 max-w-md flex-1 flex-col">
        <motion.div
          className="mb-5 flex flex-col gap-3"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
        >
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-text-secondary">{t.onboarding.memberIntroTitle}</p>
            <span className="rounded-full bg-brand-forest/10 px-2.5 py-1 text-xs font-bold tabular-nums text-brand-forest">
              {step + 1} / {TOTAL_STEPS}
            </span>
          </div>
          <p className="text-xs text-text-secondary">{t.onboarding.memberIntroHint}</p>
          <div className="flex gap-1.5">
            {Array.from({ length: TOTAL_STEPS }, (_, i) => (
              <span
                key={i}
                className={`h-2 flex-1 rounded-full transition-colors duration-300 ${
                  i <= step ? 'bg-brand-forest' : 'border border-brand-forest/40 bg-white/40'
                }`}
              />
            ))}
          </div>
        </motion.div>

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
          <Button variant="forest" size="lg" onClick={goNext} disabled={isNameStepInvalid} className="flex-1">
            {step === TOTAL_STEPS - 1 ? t.onboarding.memberFinish : t.onboarding.next}
          </Button>
        </motion.div>
      </div>
    </div>
  );
}
