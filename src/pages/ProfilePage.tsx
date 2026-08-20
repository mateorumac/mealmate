import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CalendarRange,
  Clock,
  Download,
  Globe2,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { ReactNode } from 'react';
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
  type MemberOnboardingData,
  type OwnerOnboardingData,
} from '../components/profile/OnboardingSteps';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Modal } from '../components/ui/Modal';
import { NumberStepper } from '../components/ui/NumberStepper';
import { SectionLabel } from '../components/ui/SectionLabel';
import { recipesById } from '../data/allRecipes';
import { resolveHousehold } from '../engine/household';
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

function profileToMemberOnboardingData(profile: Profile): MemberOnboardingData {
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
  };
}

function ownerProfileToOnboardingData(profile: Profile & { nutrition: NonNullable<Profile['nutrition']> }): OwnerOnboardingData {
  return {
    ...profileToMemberOnboardingData(profile),
    goal: profile.nutrition.goal,
    sex: profile.nutrition.sex,
    age: profile.nutrition.age,
    heightCm: profile.nutrition.heightCm,
    weightKg: profile.nutrition.weightKg,
    activityLevel: profile.nutrition.activityLevel,
    dailyCalorieTarget: profile.nutrition.dailyCalorieTarget,
    numberOfPeople: 2,
    mealsPerDay: 3,
  };
}

/** A settings row: leading icon badge, label, and a trailing control — the shared vocabulary
 * for every preference/action row on this page so scanning one section teaches the rest. */
function SettingsRow({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-text-secondary">
          {icon}
        </span>
        <span className="truncate text-sm font-medium text-text-primary">{label}</span>
      </div>
      {children}
    </div>
  );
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

interface ProfileCardProps {
  profile: Profile;
  isOwner: boolean;
  isEditing: boolean;
  editData: OwnerOnboardingData | MemberOnboardingData | null;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onUpdateEditData: (patch: Partial<OwnerOnboardingData> | Partial<MemberOnboardingData>) => void;
  onDelete?: () => void;
  onMakeMain?: () => void;
  onPickFavorites?: () => void;
  t: Translations;
  loc: ReturnType<typeof useLocalized>;
}

function ProfileCard({
  profile,
  isOwner,
  isEditing,
  editData,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onUpdateEditData,
  onDelete,
  onMakeMain,
  onPickFavorites,
  t,
}: ProfileCardProps) {
  return (
    <div
      className={`rounded-2xl border-2 p-4 shadow-sm transition-colors ${
        isOwner ? 'border-brand-primary bg-brand-primary-light/40' : 'border-transparent bg-surface'
      }`}
    >
      <div className="flex items-center gap-2">
        <div className="flex flex-1 items-center gap-3 text-left">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-primary-light text-2xl shadow-sm ring-2 ring-white/70">
            {profile.avatar}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-text-primary">
              {profile.name.trim() || t.profile.noProfileName}
            </p>
            <p className="text-xs text-text-secondary">{t.dietOptions[profile.dietaryPreference]}</p>
            {(profile.allergies.length > 0 || profile.healthConditions.length > 0) && (
              <div className="mt-1.5 flex flex-wrap gap-1">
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
        </div>

        <button
          type="button"
          onClick={() => (isEditing ? onCancelEdit() : onStartEdit())}
          aria-label={t.profile.edit}
          aria-pressed={isEditing}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors ${
            isEditing ? 'bg-brand-primary-light text-brand-primary' : 'text-text-secondary hover:bg-surface-secondary'
          }`}
        >
          <Pencil size={18} />
        </button>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={t.profile.deleteProfile}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-danger transition-colors hover:bg-danger/10"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>

      {!isOwner && (onMakeMain || onPickFavorites) && (
        <div className="mt-3 flex flex-wrap gap-2">
          {onPickFavorites && (
            <button
              type="button"
              onClick={onPickFavorites}
              className="rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-text-primary"
            >
              {t.profile.pickFavorites}
            </button>
          )}
          {onMakeMain && (
            <button
              type="button"
              onClick={onMakeMain}
              className="rounded-full bg-surface-secondary px-3 py-1.5 text-xs font-semibold text-text-primary"
            >
              {t.profile.makeMainProfile}
            </button>
          )}
        </div>
      )}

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
              <StepName data={editData} update={onUpdateEditData} />
              <StepDiet data={editData} update={onUpdateEditData} />
              <StepAllergies data={editData} update={onUpdateEditData} />
              <StepHealth data={editData} update={onUpdateEditData} />
              <StepPickiness data={editData} update={onUpdateEditData} />
              {needsDislikedIngredientsStep(editData) && (
                <StepDislikedIngredients data={editData} update={onUpdateEditData} />
              )}
              {isOwner && 'goal' in editData && (
                <>
                  <StepGoal data={editData} update={onUpdateEditData} />
                  <StepBiometrics data={editData} update={onUpdateEditData} />
                </>
              )}
              <div className="flex gap-3">
                <Button variant="secondary" className="flex-1 bg-surface! shadow-sm" onClick={onCancelEdit}>
                  {t.common.cancel}
                </Button>
                <Button className="flex-1" onClick={onSaveEdit}>
                  {t.common.save}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ProfilePage() {
  const { t, locale } = useTranslation();
  const loc = useLocalized();
  const navigate = useNavigate();

  const account = useAccountStore((state) => state.getActiveAccount());
  const updateProfile = useAccountStore((state) => state.updateProfile);
  const deleteProfile = useAccountStore((state) => state.deleteProfile);
  const updateSettings = useAccountStore((state) => state.updateSettings);
  const logout = useAccountStore((state) => state.logout);
  const historyEntries = useHistoryStore((state) => state.entries);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState<OwnerOnboardingData | MemberOnboardingData | null>(null);
  const [editingIsOwner, setEditingIsOwner] = useState(false);
  const [transferTarget, setTransferTarget] = useState<Profile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Profile | null>(null);
  const [redoConfirmOpen, setRedoConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  if (!account) return null;

  const activeProfile = account.profiles.find((p) => p.id === account.activeProfileId) ?? null;

  let household: ReturnType<typeof resolveHousehold> | null = null;
  try {
    household = account ? resolveHousehold(account) : null;
  } catch {
    household = null; // a broken owner is surfaced as "no household" rather than crashing the page
  }

  const startEdit = (profile: Profile) => {
    setEditingId(profile.id);
    setEditingIsOwner(profile.role === 'owner');
    setEditData(
      profile.role === 'owner' && profile.nutrition
        ? ownerProfileToOnboardingData(profile as Profile & { nutrition: NonNullable<Profile['nutrition']> })
        : profileToMemberOnboardingData(profile),
    );
  };
  const cancelEdit = () => {
    setEditingId(null);
    setEditData(null);
  };
  const saveEdit = () => {
    if (!editingId || !editData) return;
    const memberFields = {
      name: editData.name.trim(),
      avatar: editData.avatar,
      dietaryPreference: editData.dietaryPreference,
      allergies: editData.allergies,
      healthConditions: editData.healthConditions,
      hashimotoMode: editData.hashimotoMode,
      reintroducedFoods: editData.reintroducedFoods,
      pickiness: editData.pickiness,
      dislikedIngredients: editData.dislikedIngredients,
    };
    if (editingIsOwner && 'goal' in editData) {
      const isRoleTransfer = household?.owner.id !== editingId;
      updateProfile(editingId, {
        ...memberFields,
        role: 'owner',
        nutrition: {
          goal: editData.goal,
          sex: editData.sex,
          age: editData.age,
          heightCm: editData.heightCm,
          weightKg: editData.weightKg,
          activityLevel: editData.activityLevel,
          dailyCalorieTarget: editData.dailyCalorieTarget,
          macroTargets: { protein: 120, carbs: 220, fat: 70 },
        },
      });
      if (isRoleTransfer && household) {
        updateProfile(household.owner.id, { role: 'member', nutrition: undefined });
        useAccountStore.setState((state) => ({
          accounts: state.accounts.map((acc) =>
            acc.email === account!.email ? { ...acc, ownerProfileId: editingId } : acc,
          ),
        }));
      }
    } else {
      updateProfile(editingId, memberFields);
    }
    cancelEdit();
  };
  const updateEditData = (patch: Partial<OwnerOnboardingData> | Partial<MemberOnboardingData>) =>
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

  const handleLogout = () => {
    logout();
    setLogoutConfirmOpen(false);
    navigate('/');
  };

  // History is household-wide (HistoryEntry no longer carries a profileId — see
  // types/plan.ts#HistoryEntry and useHistoryStore's v2 migration), so it's shown unfiltered.
  const recentHistory = [...historyEntries].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="relative flex min-h-svh flex-col pb-8">
      {/* Calms the app-wide decorative background (see base.css) behind this page's content —
          the illustration is tuned for the welcome screen's near-empty canvas and reads as too
          busy once dense settings cards sit on top of it. */}
      <div className="absolute inset-0 -z-10 bg-surface-secondary/75" />

      <header className="sticky top-0 z-10 rounded-b-[28px] bg-surface/85 pb-4 shadow-[0_16px_32px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <h1 className="font-cursive text-3xl text-text-primary">{t.nav.profile}</h1>

          <button
            type="button"
            onClick={() => navigate('/onboarding', { state: { returnTo: 'profile' } })}
            className="group flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b from-brand-primary to-brand-forest py-2 pl-3 pr-3.5 text-sm font-semibold text-white shadow-[0_6px_16px_-4px_rgba(2,90,57,0.55)] ring-1 ring-inset ring-white/15 transition-all hover:shadow-[0_8px_20px_-4px_rgba(2,90,57,0.65)] hover:brightness-105 active:scale-[0.97] active:brightness-95"
          >
            <Plus size={16} strokeWidth={2.5} className="shrink-0 transition-transform group-active:rotate-90" />
            <span className="whitespace-nowrap">{t.profile.addProfile}</span>
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-md flex-col gap-8 px-4 pt-6">
        {/* Profiles */}
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.youSection}</SectionLabel>
          {household && (
            <ProfileCard
              key={household.owner.id}
              profile={household.owner}
              isOwner
              isEditing={editingId === household.owner.id}
              editData={editingId === household.owner.id ? editData : null}
              onStartEdit={() => startEdit(household!.owner)}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onUpdateEditData={updateEditData}
              onDelete={undefined}
              t={t}
              loc={loc}
            />
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <SectionLabel>{t.profile.householdSection}</SectionLabel>
            <button
              type="button"
              onClick={() => navigate('/onboarding/member')}
              className="flex items-center gap-1 text-xs font-semibold text-brand-primary"
            >
              <Plus size={14} strokeWidth={2.5} />
              {t.profile.addMember}
            </button>
          </div>
          {(household?.members ?? []).map((profile) => (
            <ProfileCard
              key={profile.id}
              profile={profile}
              isOwner={false}
              isEditing={editingId === profile.id}
              editData={editingId === profile.id ? editData : null}
              onStartEdit={() => startEdit(profile)}
              onCancelEdit={cancelEdit}
              onSaveEdit={saveEdit}
              onUpdateEditData={updateEditData}
              onDelete={() => setDeleteTarget(profile)}
              onMakeMain={() => setTransferTarget(profile)}
              onPickFavorites={() => navigate(`/swipe-intro?member=${profile.id}`)}
              t={t}
              loc={loc}
            />
          ))}
        </section>

        {/* Preferences */}
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.preferencesSection}</SectionLabel>

          <Card>
            <SettingsRow icon={<Users size={16} />} label={t.profile.numberOfPeople}>
              <NumberStepper
                value={account.settings.numberOfPeople}
                onChange={(numberOfPeople) => updateSettings({ numberOfPeople })}
                min={1}
                max={8}
              />
            </SettingsRow>
          </Card>

          <Card>
            <SettingsRow icon={<UtensilsCrossed size={16} />} label={t.profile.mealsPerDay}>
              <div className="flex shrink-0 gap-2">
                {[3, 4, 5].map((count) => (
                  <Chip
                    key={count}
                    label={String(count)}
                    selected={account.settings.mealsPerDay === count}
                    onClick={() => updateSettings({ mealsPerDay: count })}
                  />
                ))}
              </div>
            </SettingsRow>
          </Card>

          <Card>
            <SettingsRow icon={<CalendarRange size={16} />} label={t.profile.startDay}>
              <div className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-border/60 bg-surface/90 p-1 shadow-sm backdrop-blur-sm">
                {([
                  { day: 0, label: t.days.short.mon },
                  { day: 6, label: t.days.short.sun },
                ] as const).map(({ day, label }) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => updateSettings({ planStartDay: day })}
                    aria-pressed={account.settings.planStartDay === day}
                    className={`flex h-7 w-10 items-center justify-center rounded-full text-xs font-bold tracking-wide transition-colors ${
                      account.settings.planStartDay === day
                        ? 'bg-brand-primary text-white'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </SettingsRow>
          </Card>

          <Card>
            <SettingsRow icon={<Globe2 size={16} />} label={t.profile.languageLabel}>
              <LanguageSwitcher optionWidthClassName="w-10" />
            </SettingsRow>
          </Card>
        </section>

        {/* Activity & data */}
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.activitySection}</SectionLabel>

          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface px-4 text-base font-semibold text-text-primary shadow-sm transition-colors hover:bg-surface-secondary"
          >
            <Clock size={16} />
            {t.profile.mealHistory}
          </button>

          <Button
            variant="secondary"
            fullWidth
            className="bg-surface! shadow-sm"
            onClick={() => setRedoConfirmOpen(true)}
          >
            <RotateCcw size={16} />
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
        </section>

        {/* Account */}
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.accountSection}</SectionLabel>
          <Button
            variant="secondary"
            fullWidth
            className="bg-surface! shadow-sm"
            onClick={() => setLogoutConfirmOpen(true)}
          >
            <LogOut size={16} />
            {t.profile.logout}
          </Button>
        </section>

        {/* Danger zone */}
        <section className="flex flex-col gap-3">
          <SectionLabel>{t.profile.dangerZone}</SectionLabel>
          <Button variant="danger" fullWidth onClick={() => setClearConfirmOpen(true)}>
            <Trash2 size={16} />
            {t.profile.clearData}
          </Button>
        </section>
      </div>

      <Modal isOpen={historyOpen} onClose={() => setHistoryOpen(false)} title={t.profile.mealHistory}>
        {recentHistory.length === 0 ? (
          <p className="py-4 text-center text-sm text-text-secondary">{t.profile.noHistory}</p>
        ) : (
          <div className="-mx-1 flex max-h-[60vh] flex-col divide-y divide-border overflow-y-auto px-1">
            {recentHistory.map((entry) => {
              const recipe = recipesById.get(entry.recipeId);
              return (
                <div key={entry.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <span className="text-sm font-medium text-text-primary">
                    {recipe ? loc(recipe.name) : entry.recipeId}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-xs text-text-secondary">
                    {formatDate(entry.date, locale)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={t.profile.deleteProfile}
        icon={<Trash2 size={22} strokeWidth={2.25} />}
        tone="danger"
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
        icon={<RotateCcw size={22} strokeWidth={2.25} />}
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
        isOpen={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={t.profile.logout}
        icon={<LogOut size={22} strokeWidth={2.25} />}
        actions={
          <>
            <Button
              variant="secondary"
              className="bg-surface! shadow-sm"
              onClick={() => setLogoutConfirmOpen(false)}
            >
              {t.common.cancel}
            </Button>
            <Button onClick={handleLogout}>{t.common.confirm}</Button>
          </>
        }
      >
        {t.profile.logoutConfirm}
      </Modal>

      <Modal
        isOpen={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title={t.profile.clearData}
        icon={<AlertTriangle size={22} strokeWidth={2.25} />}
        tone="danger"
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

      <Modal
        isOpen={transferTarget !== null}
        onClose={() => setTransferTarget(null)}
        title={t.profile.makeMainProfileConfirmTitle}
        actions={
          <>
            <Button variant="secondary" className="bg-surface! shadow-sm" onClick={() => setTransferTarget(null)}>
              {t.common.cancel}
            </Button>
            <Button
              onClick={() => {
                if (!transferTarget) return;
                startEdit(transferTarget);
                setEditingIsOwner(true); // opens the edit form with the owner fields (goal/biometrics) required
                setEditData((prev) =>
                  prev
                    ? ({
                        ...prev,
                        goal: 'maintain',
                        sex: 'other',
                        age: 30,
                        heightCm: 170,
                        weightKg: 70,
                        activityLevel: 'moderate',
                        dailyCalorieTarget: 2000,
                        numberOfPeople: 2,
                        mealsPerDay: 3,
                      } as OwnerOnboardingData)
                    : prev,
                );
                setTransferTarget(null);
              }}
            >
              {t.profile.makeMainProfileNeedsInfo}
            </Button>
          </>
        }
      >
        {t.profile.makeMainProfileConfirmBody.replace('{name}', transferTarget?.name || '')}
      </Modal>
    </div>
  );
}
