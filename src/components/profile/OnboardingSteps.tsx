import { useEffect, useState } from 'react';
import { allergens } from '../../data/allergens';
import { pickyIngredients, type PickyCategory } from '../../data/pickyIngredients';
import { calculateCalorieTarget } from '../../engine/nutritionCalculator';
import { useLocalized } from '../../hooks/useLocalized';
import { useTranslation } from '../../hooks/useTranslation';
import type { Translations } from '../../i18n/translations';
import type {
  ActivityLevel,
  Allergen,
  DietaryPreference,
  Goal,
  HashimotoMode,
  HealthCondition,
  Pickiness,
  Sex,
} from '../../types/common';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Input } from '../ui/Input';
import { NumberStepper } from '../ui/NumberStepper';

const DEFAULT_SEX: Sex = 'other';
const DEFAULT_AGE = 30;
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_WEIGHT_KG = 70;
const DEFAULT_ACTIVITY_LEVEL: ActivityLevel = 'moderate';

/** The profile + account-settings fields collected across the onboarding wizard. */
export interface OnboardingData {
  name: string;
  avatar: string;
  avatarColor: string;
  dietaryPreference: DietaryPreference;
  allergies: Allergen[];
  healthConditions: HealthCondition[];
  hashimotoMode?: HashimotoMode;
  reintroducedFoods: string[];
  pickiness: Pickiness;
  dislikedIngredients: string[];
  goal: Goal;
  sex: Sex;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  dailyCalorieTarget: number;
  numberOfPeople: number;
  mealsPerDay: number;
}

export const DEFAULT_ONBOARDING_DATA: OnboardingData = {
  name: '',
  avatar: '🙂',
  avatarColor: '#2d9f6f',
  dietaryPreference: 'omnivore',
  allergies: [],
  healthConditions: [],
  hashimotoMode: undefined,
  reintroducedFoods: [],
  pickiness: 'normal',
  dislikedIngredients: [],
  goal: 'maintain',
  sex: DEFAULT_SEX,
  age: DEFAULT_AGE,
  heightCm: DEFAULT_HEIGHT_CM,
  weightKg: DEFAULT_WEIGHT_KG,
  activityLevel: DEFAULT_ACTIVITY_LEVEL,
  dailyCalorieTarget: calculateCalorieTarget({
    sex: DEFAULT_SEX,
    age: DEFAULT_AGE,
    heightCm: DEFAULT_HEIGHT_CM,
    weightKg: DEFAULT_WEIGHT_KG,
    activityLevel: DEFAULT_ACTIVITY_LEVEL,
    goal: 'maintain',
  }),
  numberOfPeople: 2,
  mealsPerDay: 3,
};

export interface StepProps {
  data: OnboardingData;
  update: (patch: Partial<OnboardingData>) => void;
}

function toggleInArray<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

// --- Step 1: Name & Avatar --------------------------------------------------

const AVATAR_OPTIONS = [
  '🙂', '😄', '😎', '🤓', '🥳', '🧑‍🍳', '👩‍🍳', '👨‍🍳', '🐱', '🐶', '🦊', '🐼',
];

const COLOR_OPTIONS = ['#2d9f6f', '#f59e42', '#3b82f6', '#ef4444', '#a855f7', '#eab308'];

export function StepName({ data, update }: StepProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.nameQuestion}</h2>

      <div className="flex flex-col items-center gap-3">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full text-4xl"
          style={{ backgroundColor: `${data.avatarColor}22` }}
        >
          {data.avatar}
        </div>
        <Input
          value={data.name}
          onChange={(event) => update({ name: event.target.value })}
          placeholder={t.onboarding.nameQuestion}
          autoFocus
        />
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.avatarLabel}</p>
        {/* Selection uses a real border (inside the box model), not a ring/box-shadow — a
            box-shadow overflow can bleed outside the element and get clipped by the wizard's
            overflow-hidden step-transition container; a border never can. */}
        <div className="grid grid-cols-6 gap-2">
          {AVATAR_OPTIONS.map((avatar) => (
            <button
              key={avatar}
              type="button"
              onClick={() => update({ avatar })}
              aria-pressed={data.avatar === avatar}
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 text-xl transition-colors ${
                data.avatar === avatar
                  ? 'border-brand-primary bg-brand-primary-light'
                  : 'border-transparent bg-surface-secondary hover:bg-border'
              }`}
            >
              {avatar}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.colorLabel}</p>
        <div className="flex gap-3">
          {COLOR_OPTIONS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => update({ avatarColor: color })}
              aria-pressed={data.avatarColor === color}
              aria-label={color}
              className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                data.avatarColor === color ? 'border-text-primary' : 'border-transparent'
              }`}
            >
              <span className="h-7 w-7 rounded-full" style={{ backgroundColor: color }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// --- Step 2: Dietary Preference ---------------------------------------------

const DIET_EMOJI: Record<DietaryPreference, string> = {
  omnivore: '🍽️',
  vegetarian: '🥦',
  vegan: '🌱',
  pescatarian: '🐟',
  keto: '🥑',
  paleo: '🍖',
};

export function StepDiet({ data, update }: StepProps) {
  const { t } = useTranslation();
  const diets: DietaryPreference[] = ['omnivore', 'vegetarian', 'vegan', 'pescatarian', 'keto', 'paleo'];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.dietQuestion}</h2>
      <div className="grid grid-cols-2 gap-3">
        {diets.map((diet) => (
          <Card
            key={diet}
            onClick={() => update({ dietaryPreference: diet })}
            selected={data.dietaryPreference === diet}
          >
            <div className="flex flex-col items-center gap-2 py-2 text-center">
              <span className="text-3xl">{DIET_EMOJI[diet]}</span>
              <span className="text-sm font-semibold text-text-primary">{t.dietOptions[diet]}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// --- Step 3: Allergies -------------------------------------------------------

const ALLERGEN_LABEL_KEY: Record<Allergen, keyof Translations['allergenLabels']> = {
  gluten: 'gluten',
  dairy: 'dairy',
  nuts: 'nuts',
  'tree-nuts': 'treeNuts',
  eggs: 'eggs',
  soy: 'soy',
  shellfish: 'shellfish',
  fish: 'fish',
  sesame: 'sesame',
};

export function StepAllergies({ data, update }: StepProps) {
  const { t } = useTranslation();
  const allAllergens = Object.keys(allergens) as Allergen[];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.allergiesQuestion}</h2>
      <Chip
        label={t.onboarding.noAllergies}
        selected={data.allergies.length === 0}
        onClick={() => update({ allergies: [] })}
      />
      <div className="flex flex-wrap gap-2">
        {allAllergens.map((allergen) => (
          <Chip
            key={allergen}
            emoji={allergens[allergen].emoji}
            label={t.allergenLabels[ALLERGEN_LABEL_KEY[allergen]]}
            selected={data.allergies.includes(allergen)}
            onClick={() => update({ allergies: toggleInArray(data.allergies, allergen) })}
          />
        ))}
      </div>
    </div>
  );
}

// --- Step 4: Health Conditions ----------------------------------------------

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

const REINTRODUCTION_GROUPS: { key: string; label: { hr: string; en: string } }[] = [
  { key: 'nightshades', label: { hr: 'Pomoćnice (rajčica, krumpir)', en: 'Nightshades (tomato, potato)' } },
  { key: 'dairy', label: { hr: 'Mliječni proizvodi', en: 'Dairy' } },
  { key: 'grains', label: { hr: 'Žitarice', en: 'Grains' } },
  { key: 'legumes', label: { hr: 'Mahunarke', en: 'Legumes' } },
  { key: 'eggs', label: { hr: 'Jaja', en: 'Eggs' } },
  { key: 'nuts-seeds', label: { hr: 'Orašasti plodovi i sjemenke', en: 'Nuts & Seeds' } },
];

export function StepHealth({ data, update }: StepProps) {
  const { t } = useTranslation();
  const loc = useLocalized();
  const allConditions: HealthCondition[] = [
    'hashimoto',
    'diabetes',
    'hypertension',
    'high-cholesterol',
    'celiac',
    'ibs',
    'gout',
    'kidney-disease',
  ];
  const hasHashimoto = data.healthConditions.includes('hashimoto');

  const toggleCondition = (condition: HealthCondition) => {
    const next = toggleInArray(data.healthConditions, condition);
    const patch: Partial<OnboardingData> = { healthConditions: next };
    if (condition === 'hashimoto' && !next.includes('hashimoto')) {
      patch.hashimotoMode = undefined;
      patch.reintroducedFoods = [];
    }
    update(patch);
  };

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.healthQuestion}</h2>
      <Chip
        label={t.onboarding.noConditions}
        selected={data.healthConditions.length === 0}
        onClick={() => update({ healthConditions: [], hashimotoMode: undefined, reintroducedFoods: [] })}
      />
      <div className="flex flex-wrap gap-2">
        {allConditions.map((condition) => (
          <Chip
            key={condition}
            label={t.conditionLabels[CONDITION_LABEL_KEY[condition]]}
            selected={data.healthConditions.includes(condition)}
            onClick={() => toggleCondition(condition)}
          />
        ))}
      </div>

      {hasHashimoto && (
        <div className="flex flex-col gap-4 rounded-2xl bg-brand-secondary-light p-4">
          <div>
            <p className="mb-2 text-sm font-semibold text-text-primary">
              {t.onboarding.hashimotoPhase}
            </p>
            <div className="flex gap-2">
              <Chip
                label={t.onboarding.elimination}
                selected={data.hashimotoMode === 'strict'}
                onClick={() => update({ hashimotoMode: 'strict', reintroducedFoods: [] })}
              />
              <Chip
                label={t.onboarding.maintenance}
                selected={data.hashimotoMode === 'moderate'}
                onClick={() => update({ hashimotoMode: 'moderate' })}
              />
            </div>
          </div>

          {data.hashimotoMode === 'moderate' && (
            <div>
              <p className="mb-2 text-sm font-semibold text-text-primary">{t.onboarding.reintroduce}</p>
              <div className="flex flex-wrap gap-2">
                {REINTRODUCTION_GROUPS.map((group) => (
                  <Chip
                    key={group.key}
                    label={loc(group.label)}
                    selected={data.reintroducedFoods.includes(group.key)}
                    onClick={() =>
                      update({ reintroducedFoods: toggleInArray(data.reintroducedFoods, group.key) })
                    }
                  />
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-text-secondary">{t.onboarding.hashimotoDisclaimer}</p>
        </div>
      )}
    </div>
  );
}

// --- Step 5: Pickiness -------------------------------------------------------

const PICKY_CATEGORY_ORDER: PickyCategory[] = ['vegetables', 'fruits', 'proteins', 'textures', 'spices'];

export function StepPickiness({ data, update }: StepProps) {
  const { t } = useTranslation();

  const options: { value: Pickiness; label: string }[] = [
    { value: 'normal', label: t.onboarding.notPicky },
    { value: 'picky', label: t.onboarding.littlePicky },
    { value: 'very-picky', label: t.onboarding.veryPicky },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.pickinessQuestion}</h2>
      <div className="flex flex-col gap-2">
        {options.map((option) => (
          <Card
            key={option.value}
            onClick={() => update({ pickiness: option.value })}
            selected={data.pickiness === option.value}
          >
            <span className="text-sm font-semibold text-text-primary">{option.label}</span>
          </Card>
        ))}
      </div>
    </div>
  );
}

// --- Step 5b: Disliked ingredients (shown only when the user isn't "not picky") --------

/** Whether the disliked-ingredients step applies and shouldn't be skipped during navigation. */
export function needsDislikedIngredientsStep(data: OnboardingData): boolean {
  return data.pickiness !== 'normal';
}

export function StepDislikedIngredients({ data, update }: StepProps) {
  const { t } = useTranslation();
  const loc = useLocalized();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold text-text-primary">
          {t.onboarding.dislikedIngredientsQuestion}
        </h2>
        <p className="mt-2 text-sm text-text-secondary">{t.onboarding.dislikedIngredientsHint}</p>
      </div>

      <div className="flex flex-col gap-4">
        {PICKY_CATEGORY_ORDER.map((category) => (
          <div key={category}>
            <p className="mb-2 text-sm font-semibold text-text-secondary">
              {t.pickyCategories[category]}
            </p>
            <div className="flex flex-wrap gap-2">
              {pickyIngredients
                .filter((ingredient) => ingredient.category === category)
                .map((ingredient) => (
                  <Chip
                    key={ingredient.key}
                    label={loc(ingredient.label)}
                    selected={data.dislikedIngredients.includes(ingredient.key)}
                    onClick={() =>
                      update({
                        dislikedIngredients: toggleInArray(data.dislikedIngredients, ingredient.key),
                      })
                    }
                  />
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Step 6: Goal -------------------------------------------------------------

const GOAL_OPTIONS: { value: Goal; labelKey: keyof Translations['goalLabels']; emoji: string }[] = [
  { value: 'lose-weight', labelKey: 'loseWeight', emoji: '⚖️' },
  { value: 'maintain', labelKey: 'maintain', emoji: '🎯' },
  { value: 'gain-muscle', labelKey: 'gainMuscle', emoji: '💪' },
  { value: 'eat-healthier', labelKey: 'eatHealthier', emoji: '🥗' },
  { value: 'save-time', labelKey: 'saveTime', emoji: '⏱️' },
];

export function StepGoal({ data, update }: StepProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.goalQuestion}</h2>
      <div className="flex flex-col gap-2">
        {GOAL_OPTIONS.map((option) => (
          <Card
            key={option.value}
            onClick={() => update({ goal: option.value })}
            selected={data.goal === option.value}
          >
            <div className="flex items-center gap-3">
              <span className="text-2xl">{option.emoji}</span>
              <span className="text-sm font-semibold text-text-primary">
                {t.goalLabels[option.labelKey]}
              </span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// --- Step 6b: Biometrics (feeds the calorie estimate) -----------------------

const SEX_OPTIONS: Sex[] = ['male', 'female', 'other'];

const ACTIVITY_LEVEL_OPTIONS: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'active'];

export function StepBiometrics({ data, update }: StepProps) {
  const { t } = useTranslation();

  // The calorie target auto-recomputes as biometrics/goal change, unless the user has
  // manually typed their own number into the estimate field — then their value sticks.
  const [overridden, setOverridden] = useState(false);
  const estimate = calculateCalorieTarget({
    sex: data.sex,
    age: data.age,
    heightCm: data.heightCm,
    weightKg: data.weightKg,
    activityLevel: data.activityLevel,
    goal: data.goal,
  });

  useEffect(() => {
    if (!overridden) update({ dailyCalorieTarget: estimate });
    // Only re-run when the computed estimate itself changes — `update`/`overridden` are
    // stable references from the caller's perspective within a given render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estimate, overridden]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.biometricsQuestion}</h2>
        <p className="mt-2 text-sm text-text-secondary">{t.onboarding.biometricsHint}</p>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.sexLabel}</p>
        <div className="flex gap-2">
          {SEX_OPTIONS.map((sex) => (
            <Chip
              key={sex}
              label={t.onboarding.sexOptions[sex]}
              selected={data.sex === sex}
              onClick={() => update({ sex })}
            />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Input
          type="number"
          label={t.onboarding.ageLabel}
          value={data.age}
          onChange={(event) => update({ age: Number(event.target.value) || 0 })}
          min={13}
          max={100}
        />
        <Input
          type="number"
          label={t.onboarding.heightLabel}
          value={data.heightCm}
          onChange={(event) => update({ heightCm: Number(event.target.value) || 0 })}
          min={100}
          max={250}
        />
        <Input
          type="number"
          label={t.onboarding.weightLabel}
          value={data.weightKg}
          onChange={(event) => update({ weightKg: Number(event.target.value) || 0 })}
          min={30}
          max={300}
        />
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">
          {t.onboarding.activityLevelQuestion}
        </p>
        <div className="flex flex-col gap-2">
          {ACTIVITY_LEVEL_OPTIONS.map((level) => (
            <Card
              key={level}
              onClick={() => update({ activityLevel: level })}
              selected={data.activityLevel === level}
            >
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-semibold text-text-primary">
                  {t.onboarding.activityLevels[level].label}
                </span>
                <span className="text-xs text-text-secondary">
                  {t.onboarding.activityLevels[level].hint}
                </span>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-brand-primary-light p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-primary">
          {t.onboarding.estimatedCalories}
        </p>
        <Input
          type="number"
          value={data.dailyCalorieTarget}
          onChange={(event) => {
            setOverridden(true);
            update({ dailyCalorieTarget: Number(event.target.value) || 0 });
          }}
          min={1000}
          max={5000}
          step={50}
        />
        <p className="mt-2 text-xs text-text-secondary">{t.onboarding.calorieOverrideHint}</p>
      </div>
    </div>
  );
}

// --- Step 7: Household ---------------------------------------------------------

export function StepHousehold({ data, update }: StepProps) {
  const { t } = useTranslation();
  const mealCounts = [2, 3, 4];

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.householdQuestion}</h2>
      <Card>
        <NumberStepper
          label={t.profile.numberOfPeople}
          value={data.numberOfPeople}
          onChange={(numberOfPeople) => update({ numberOfPeople })}
          min={1}
          max={12}
        />
      </Card>

      <div>
        <p className="mb-2 text-sm font-medium text-text-secondary">
          {t.onboarding.mealsPerDayQuestion}
        </p>
        <div className="flex gap-2">
          {mealCounts.map((count) => (
            <Chip
              key={count}
              label={String(count)}
              selected={data.mealsPerDay === count}
              onClick={() => update({ mealsPerDay: count })}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
