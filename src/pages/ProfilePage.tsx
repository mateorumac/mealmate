import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  needsDislikedIngredientsStep,
  StepAllergies,
  StepBiometrics,
  StepDiet,
  StepDislikedIngredients,
  StepGoal,
  StepHealth,
  StepName,
  StepPickiness,
  type OnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Modal } from '../components/ui/Modal';
import { NumberStepper } from '../components/ui/NumberStepper';
import { recipesById } from '../data/allRecipes';
import { useLocalized } from '../hooks/useLocalized';
import { useTranslation } from '../hooks/useTranslation';
import type { Translations } from '../i18n/translations';
import { useAccountStore } from '../stores/useAccountStore';
import { useHistoryStore } from '../stores/useHistoryStore';
import { formatDate } from '../utils/format';
import type { Profile } from '../types/account';
import type { HealthCondition } from '../types/common';

const CONDITION_LABEL_KEY: Record<HealthCondition, keyof Translations['conditionLabels']> = {
  hashimoto: 'hashimoto',
  diabetes: 'diabetes',
  hypertension: 'hypertension',
  'high-cholesterol': 'highCholesterol',
  celiac: 'celiac',
  ibs: 'ibs',
  gout: 'gout',
  'kidney-disease': 'kidneyDisease',
};

function profileToOnboardingData(profile: Profile): OnboardingData {
  return {
    name: profile.name,
    avatar: profile.avatar,
    avatarColor: '#2d9f6f',
    dietaryPreference: profile.dietaryPreference,
    allergies: profile.allergies,
    healthConditions: profile.healthConditions,
    hashimotoMode: profile.hashimotoMode,
    reintroducedFoods: profile.reintroducedFoods ?? [],
    pickiness: profile.pickiness,
    dislikedIngredients: profile.dislikedIngredients,
    goal: profile.goal,
    sex: profile.sex,
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    activityLevel: profile.activityLevel,
    dailyCalorieTarget: profile.dailyCalorieTarget,
    numberOfPeople: 2,
    mealsPerDay: 3,
  };
}

/** Downloads all persisted MealMate localStorage data as a single JSON backup file. */
function exportBackup() {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;
    const raw = localStorage.getItem(key);
    try {
      data[key] = raw ? JSON.parse(raw) : null;
    } catch {
      data[key] = raw;
    }
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'mealmate-backup.json';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function ProfilePage() {
  const { t, locale } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();

  const account = useAccountStore((state) => state.getActiveAccount());
  const setActiveProfile = useAccountStore((state) => state.setActiveProfile);
  const updateProfile = useAccountStore((state) => state.updateProfile);
  const deleteProfile = useAccountStore((state) => state.deleteProfile);
  const updateSettings = useAccountStore((state) => state.updateSettings);
  const historyEntries = useHistoryStore((state) => state.entries);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<OnboardingData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [redoConfirmOpen, setRedoConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  if (!account) return null;

  const activeProfile = account.profiles.find((p) => p.id === account.activeProfileId) ?? null;

  const startEdit = (profile: Profile) => {
    setEditingId(profile.id);
    setEditData(profileToOnboardingData(profile));
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditData(null);
  };
  const saveEdit = () => {
    if (!editingId || !editData) return;
    updateProfile(editingId, {
      name: editData.name.trim(),
      avatar: editData.avatar,
      dietaryPreference: editData.dietaryPreference,
      allergies: editData.allergies,
      healthConditions: editData.healthConditions,
      hashimotoMode: editData.hashimotoMode,
      reintroducedFoods: editData.reintroducedFoods,
      pickiness: editData.pickiness,
      dislikedIngredients: editData.dislikedIngredients,
      goal: editData.goal,
      sex: editData.sex,
      age: editData.age,
      heightCm: editData.heightCm,
      weightKg: editData.weightKg,
      activityLevel: editData.activityLevel,
      dailyCalorieTarget: editData.dailyCalorieTarget,
    });
    cancelEdit();
  };
  const updateEditData = (patch: Partial<OnboardingData>) =>
    setEditData((prev) => (prev ? { ...prev, ...patch } : prev));

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (editingId === deleteTarget.id) cancelEdit();
    deleteProfile(deleteTarget.id);
    setDeleteTarget(null);
  };

  const handleRedoSwipe = () => {
    if (!activeProfile) return;
    updateProfile(activeProfile.id, {
      swipeHistory: [],
      likedRecipeIds: [],
      dislikedRecipeIds: [],
      cuisinePreferences: [],
      flavorPreferences: [],
      hasCompletedSwipeOnboarding: false,
      swipeOnboardingCount: 0,
    });
    setRedoConfirmOpen(false);
    navigate('/swipe-intro');
  };

  const handleClearData = () => {
    localStorage.clear();
    navigate('/');
  };

  const recentHistory = [...historyEntries]
    .filter((entry) => entry.profileId === activeProfile?.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="flex min-h-svh flex-col gap-8 px-4 py-6">
      {/* Profiles */}
      <section className="mx-auto flex w-full max-w-md flex-col gap-3">
        <h1 className="text-lg font-bold text-text-primary">{t.profile.editProfile}</h1>

        {account.profiles.map((profile) => {
          const isActive = profile.id === account.activeProfileId;
          const isEditing = editingId === profile.id;

          return (
            <div
              key={profile.id}
              className={`rounded-2xl border-2 bg-surface p-4 shadow-sm transition-colors ${
                isActive ? 'border-brand-primary' : 'border-transparent'
              }`}
            >
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveProfile(profile.id)}
                  className="flex flex-1 items-center gap-3 text-left"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-2xl">
                    {profile.avatar}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text-primary">
                      {profile.name.trim() || t.profile.noProfileName}
                    </p>
                    <p className="text-xs text-text-secondary">{t.dietOptions[profile.dietaryPreference]}</p>
                    {(profile.allergies.length > 0 || profile.healthConditions.length > 0) && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {profile.allergies.length > 0 && (
                          <span className="rounded-full bg-surface-secondary px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                            ⚠️ {profile.allergies.length} {t.profile.allergiesCount}
                          </span>
                        )}
                        {profile.healthConditions.map((condition) => (
                          <span
                            key={condition}
                            className="rounded-full bg-brand-secondary-light px-2 py-0.5 text-[11px] font-medium text-brand-secondary"
                          >
                            {t.conditionLabels[CONDITION_LABEL_KEY[condition]]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => (isEditing ? cancelEdit() : startEdit(profile))}
                  aria-label={t.profile.edit}
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
                    isEditing ? 'bg-brand-primary-light text-brand-primary' : 'text-text-secondary hover:bg-surface-secondary'
                  }`}
                >
                  <Pencil size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(profile)}
                  aria-label={t.profile.deleteProfile}
                  disabled={account.profiles.length <= 1}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-danger transition-colors hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Trash2 size={18} />
                </button>
              </div>

              <AnimatePresence>
                {isEditing && editData && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 flex flex-col gap-6 border-t border-border pt-4">
                      <StepName data={editData} update={updateEditData} />
                      <StepDiet data={editData} update={updateEditData} />
                      <StepAllergies data={editData} update={updateEditData} />
                      <StepHealth data={editData} update={updateEditData} />
                      <StepPickiness data={editData} update={updateEditData} />
                      {needsDislikedIngredientsStep(editData) && (
                        <StepDislikedIngredients data={editData} update={updateEditData} />
                      )}
                      <StepGoal data={editData} update={updateEditData} />
                      <StepBiometrics data={editData} update={updateEditData} />
                      <div className="flex gap-3">
                        <Button
                          variant="secondary"
                          className="flex-1 bg-surface! shadow-sm"
                          onClick={cancelEdit}
                        >
                          {t.common.cancel}
                        </Button>
                        <Button className="flex-1" onClick={saveEdit}>
                          {t.common.save}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        <Button
          variant="secondary"
          fullWidth
          className="bg-surface! shadow-sm"
          onClick={() => navigate('/onboarding', { state: { returnTo: 'profile' } })}
        >
          <Plus size={18} />
          {t.profile.addProfile}
        </Button>
      </section>

      {/* Settings */}
      <section className="mx-auto flex w-full max-w-md flex-col gap-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-text-tertiary">
          {t.nav.profile}
        </h2>

        <Card>
          <NumberStepper
            label={t.profile.numberOfPeople}
            value={account.settings.numberOfPeople}
            onChange={(numberOfPeople) => updateSettings({ numberOfPeople })}
            min={1}
            max={8}
          />
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-text-primary">{t.profile.mealsPerDay}</span>
            <div className="flex gap-2">
              {[2, 3, 4].map((count) => (
                <Chip
                  key={count}
                  label={String(count)}
                  selected={account.settings.mealsPerDay === count}
                  onClick={() => updateSettings({ mealsPerDay: count })}
                />
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-text-primary">{t.profile.startDay}</span>
            <div className="flex gap-2">
              <Chip
                label={t.profile.monday}
                selected={account.settings.planStartDay === 0}
                onClick={() => updateSettings({ planStartDay: 0 })}
              />
              <Chip
                label={t.profile.sunday}
                selected={account.settings.planStartDay === 6}
                onClick={() => updateSettings({ planStartDay: 6 })}
              />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-text-primary">{t.profile.languageLabel}</span>
            <LanguageSwitcher />
          </div>
        </Card>
      </section>

      {/* Actions */}
      <section className="mx-auto flex w-full max-w-md flex-col gap-3">
        <Card>
          <button
            type="button"
            onClick={() => setHistoryOpen((open) => !open)}
            className="flex w-full items-center justify-between"
          >
            <span className="text-sm font-medium text-text-primary">{t.profile.mealHistory}</span>
            <ChevronDown
              size={18}
              className={`text-text-tertiary transition-transform ${historyOpen ? 'rotate-180' : ''}`}
            />
          </button>
          <AnimatePresence>
            {historyOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
                  {recentHistory.length === 0 ? (
                    <p className="py-2 text-center text-sm text-text-secondary">{t.profile.noHistory}</p>
                  ) : (
                    recentHistory.map((entry) => {
                      const recipe = recipesById.get(entry.recipeId);
                      return (
                        <div key={entry.id} className="flex items-center justify-between text-sm">
                          <span className="text-text-secondary">{formatDate(entry.date, locale)}</span>
                          <span className="truncate text-text-primary">
                            {recipe ? loc(recipe.name) : entry.recipeId}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>

        <Button
          variant="secondary"
          fullWidth
          className="bg-surface! shadow-sm"
          onClick={() => setRedoConfirmOpen(true)}
        >
          {t.profile.redoSwipe}
        </Button>

        <Button
          variant="secondary"
          fullWidth
          className="bg-surface! shadow-sm"
          onClick={exportBackup}
        >
          <Download size={16} />
          {t.profile.exportData}
        </Button>

        <Button variant="danger" fullWidth onClick={() => setClearConfirmOpen(true)}>
          {t.profile.clearData}
        </Button>
      </section>

      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t.profile.deleteProfile}
        actions={
          <>
            <Button
              variant="secondary"
              className="bg-surface! shadow-sm"
              onClick={() => setDeleteTarget(null)}
            >
              {t.common.cancel}
            </Button>
            <Button variant="danger" onClick={confirmDelete}>
              {t.common.delete}
            </Button>
          </>
        }
      >
        {t.profile.deleteConfirm}
      </Modal>

      <Modal
        isOpen={redoConfirmOpen}
        onClose={() => setRedoConfirmOpen(false)}
        title={t.profile.redoSwipe}
        actions={
          <>
            <Button
              variant="secondary"
              className="bg-surface! shadow-sm"
              onClick={() => setRedoConfirmOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button onClick={handleRedoSwipe}>{t.common.confirm}</Button>
          </>
        }
      >
        {t.profile.redoSwipeConfirm}
      </Modal>

      <Modal
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title={t.profile.clearData}
        actions={
          <>
            <Button
              variant="secondary"
              className="bg-surface! shadow-sm"
              onClick={() => setClearConfirmOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button variant="danger" onClick={handleClearData}>
              {t.common.delete}
            </Button>
          </>
        }
      >
        {t.profile.clearConfirm}
      </Modal>
    </div>
  );
}
