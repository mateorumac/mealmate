import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import iconBackInTime from '../../assets/icons/back-in-time.png';
import iconClam from '../../assets/icons/clam.png';
import iconEggs from '../../assets/icons/eggs.png';
import iconFish from '../../assets/icons/fish.png';
import iconFishAllergy from '../../assets/icons/fish-allergy.png';
import iconGlutenFree from '../../assets/icons/gluten-free.png';
import iconIdk from '../../assets/icons/idk.png';
import iconKeto from '../../assets/icons/keto.png';
import iconLightActivity from '../../assets/icons/light-activity.png';
import iconLupin from '../../assets/icons/lupin.png';
import iconMilkBox from '../../assets/icons/milk-box.png';
import iconModerateActivity from '../../assets/icons/moderate-activity.png';
import iconMuscle from '../../assets/icons/muscle.png';
import iconNuts from '../../assets/icons/nuts.png';
import iconOmnivore from '../../assets/icons/omnivore.png';
import iconPaleo from '../../assets/icons/paleo-diet.png';
import iconSalad from '../../assets/icons/salad.png';
import iconScales from '../../assets/icons/scales.png';
import iconSesame from '../../assets/icons/sesame.png';
import iconSitting from '../../assets/icons/sitting.png';
import iconSoyBean from '../../assets/icons/soy-bean.png';
import iconVegan from '../../assets/icons/vegan.png';
import iconVegetarian from '../../assets/icons/vegetarian.png';
import iconVeryActive from '../../assets/icons/very-active.png';
import iconWeighScale from '../../assets/icons/weigh-scale.png';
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
import { fadeRiseItem, staggerContainer } from '../../utils/motion';
import { isNumberFieldComplete } from '../../utils/numberFieldAdvance';
import { Chip } from '../ui/Chip';
import { Input } from '../ui/Input';
import { NumberStepper } from '../ui/NumberStepper';

/** Every step's content enters with the same staggered fade/rise as the welcome screen, so the
 * wizard reads as part of the same design family rather than a bare, unanimated form. `gap`
 * defaults to the wizard's usual section spacing; the denser biometrics step (5 sections
 * instead of the usual 1-3) tightens it to keep the step fitting the sheet without scrolling. */
function StepStage({ children, gap = 'gap-6' }: { children: ReactNode; gap?: string }) {
  return (
    <motion.div
      className={`flex flex-col ${gap}`}
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {children}
    </motion.div>
  );
}

const DEFAULT_SEX: Sex = 'other';
const DEFAULT_AGE = 30;
const DEFAULT_HEIGHT_CM = 170;
const DEFAULT_WEIGHT_KG = 70;
const DEFAULT_ACTIVITY_LEVEL: ActivityLevel = 'moderate';

/** Constraint fields every profile (owner or member) collects — the shorter member wizard stops
 * here. */
export interface MemberOnboardingData {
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
}

/** Adds the goal/biometrics/household fields only the owner wizard collects — nutrition lives
 * only on the owner (see types/account.ts#Profile.nutrition). */
export interface OwnerOnboardingData extends MemberOnboardingData {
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

export const DEFAULT_MEMBER_ONBOARDING_DATA: MemberOnboardingData = {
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
};

export const DEFAULT_OWNER_ONBOARDING_DATA: OwnerOnboardingData = {
  ...DEFAULT_MEMBER_ONBOARDING_DATA,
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

export interface MemberStepProps {
  data: MemberOnboardingData;
  update: (patch: Partial<MemberOnboardingData>) => void;
}

export interface OwnerStepProps {
  data: OwnerOnboardingData;
  update: (patch: Partial<OwnerOnboardingData>) => void;
}

function toggleInArray<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

// --- Step 1: Name & Avatar --------------------------------------------------

const AVATAR_OPTIONS = [
  '🙂', '😄', '😎', '🤓', '🥳', '🧑‍🍳', '👩‍🍳', '👨‍🍳', '🐱', '🐶', '🦊', '🐼',
];

const COLOR_OPTIONS = [
  '#2d9f6f', '#f59e42', '#3b82f6', '#ef4444', '#a855f7', '#eab308',
  '#14b8a6', '#ec4899', '#6366f1', '#b45309', '#06b6d4', '#65a30d',
];

export function StepName({ data, update }: MemberStepProps) {
  const { t } = useTranslation();

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.nameQuestion}
      </motion.h2>

      <motion.div variants={fadeRiseItem} className="flex flex-col items-center gap-3">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full text-4xl shadow-sm"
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
      </motion.div>

      <motion.div variants={fadeRiseItem}>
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
      </motion.div>

      <motion.div variants={fadeRiseItem}>
        <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.colorLabel}</p>
        {/* Same grid rhythm as the avatar picker above, and the same real-border (not
            ring/box-shadow) selection style — `aspect-square` backs up the fixed h/w so the
            selection border always renders as a true circle, never squashed by its grid cell. */}
        <div className="grid grid-cols-6 gap-2">
          {COLOR_OPTIONS.map((color) => (
            <button
              key={color}
              type="button"
              onClick={() => update({ avatarColor: color })}
              aria-pressed={data.avatarColor === color}
              aria-label={color}
              className={`flex aspect-square h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                data.avatarColor === color ? 'border-brand-forest' : 'border-transparent'
              }`}
            >
              <span className="h-8 w-8 rounded-full shadow-sm" style={{ backgroundColor: color }} />
            </button>
          ))}
        </div>
      </motion.div>
    </StepStage>
  );
}

// --- Step 2: Dietary Preference ---------------------------------------------

const DIET_ICON: Record<DietaryPreference, string> = {
  omnivore: iconOmnivore,
  vegetarian: iconVegetarian,
  vegan: iconVegan,
  pescatarian: iconFish,
  keto: iconKeto,
  paleo: iconPaleo,
};

/** Each diet gets its own gradient and a matching border tint — six clearly different hues
 * (not six shades of green) so the grid reads as distinct categories at a glance. Selection
 * still overrides the border to the wizard's one forest-green accent, so "which one is picked"
 * never has to compete with "what color is this category". */
const DIET_GRADIENT: Record<DietaryPreference, string> = {
  omnivore: 'linear-gradient(155deg, #ffe9cf, #ffcb8f)',
  vegetarian: 'linear-gradient(155deg, #dff6e2, #a8e3af)',
  vegan: 'linear-gradient(155deg, #d3f5ee, #93ded0)',
  pescatarian: 'linear-gradient(155deg, #dcedff, #a3cdfb)',
  keto: 'linear-gradient(155deg, #ece2fb, #c6a3f2)',
  paleo: 'linear-gradient(155deg, #ffe1db, #ffaa9a)',
};

const DIET_BORDER: Record<DietaryPreference, string> = {
  omnivore: 'rgba(217, 119, 6, 0.3)',
  vegetarian: 'rgba(22, 130, 82, 0.28)',
  vegan: 'rgba(13, 148, 136, 0.3)',
  pescatarian: 'rgba(37, 99, 235, 0.28)',
  keto: 'rgba(147, 51, 234, 0.28)',
  paleo: 'rgba(220, 38, 38, 0.28)',
};

export function StepDiet({ data, update }: MemberStepProps) {
  const { t } = useTranslation();
  const diets: DietaryPreference[] = ['omnivore', 'vegetarian', 'vegan', 'pescatarian', 'keto', 'paleo'];

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.dietQuestion}
      </motion.h2>
      <motion.div variants={fadeRiseItem} className="grid grid-cols-2 gap-3">
        {diets.map((diet) => {
          const selected = data.dietaryPreference === diet;
          return (
            // A one-off button rather than the shared <Card>: each option carries its own
            // gradient and border tint, which Card's fixed surface/tint background can't
            // express. Card's own shape language (rounded-2xl, p-4, shadow-sm) is kept.
            <button
              key={diet}
              type="button"
              onClick={() => update({ dietaryPreference: diet })}
              aria-pressed={selected}
              className={`relative flex flex-col items-center gap-2.5 rounded-2xl border-[2.5px] p-4 py-5 text-center transition-all duration-200 ${
                selected
                  ? 'shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]'
                  : 'shadow-sm hover:shadow-md'
              }`}
              style={{
                backgroundImage: DIET_GRADIENT[diet],
                borderColor: selected ? 'var(--brand-forest)' : DIET_BORDER[diet],
              }}
            >
              {selected && (
                <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
              <img
                src={DIET_ICON[diet]}
                alt=""
                className="h-14 w-14 select-none object-contain"
                draggable={false}
              />
              <span className="text-[15px] font-bold tracking-tight text-text-primary">
                {t.dietOptions[diet]}
              </span>
            </button>
          );
        })}
      </motion.div>
    </StepStage>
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

/** Same outline-icon set as the diet step, not `allergens.ts`'s emoji — no dedicated tree-nuts
 * icon was provided, so `lupin` (a nut/seed-pod shape) stands in for it. */
const ALLERGEN_ICON: Record<Allergen, string> = {
  gluten: iconGlutenFree,
  dairy: iconMilkBox,
  nuts: iconNuts,
  'tree-nuts': iconLupin,
  eggs: iconEggs,
  soy: iconSoyBean,
  shellfish: iconClam,
  fish: iconFishAllergy,
  sesame: iconSesame,
};

/** `#rrggbb` + alpha -> `rgba(...)`, for the selection border tint below — derived from each
 * allergen's own `allergens.ts` color rather than a hand-maintained second table. */
function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** A two-stop gradient per allergen, same 155deg direction and pastel-to-mid weight as the diet
 * step's `DIET_GRADIENT` — the two grids are meant to read as one family, so this mirrors that
 * step's look exactly rather than inventing a second gradient style. Hand-tuned (not derived
 * from `allergens.color` by formula) so visually close base colors — nuts/tree-nuts, dairy/fish,
 * gluten/eggs — still land as distinguishable tiles. */
const ALLERGEN_GRADIENT: Record<Allergen, string> = {
  gluten: 'linear-gradient(155deg, #fdecd2, #f8cf8f)',
  dairy: 'linear-gradient(155deg, #dbeafe, #a8cdfb)',
  nuts: 'linear-gradient(155deg, #f2e2cf, #d9b98c)',
  'tree-nuts': 'linear-gradient(155deg, #f7ded7, #e0af9d)',
  eggs: 'linear-gradient(155deg, #fef3d0, #fbdd8f)',
  soy: 'linear-gradient(155deg, #eaf4d2, #cbe39a)',
  shellfish: 'linear-gradient(155deg, #fde1de, #f7aca5)',
  fish: 'linear-gradient(155deg, #d7f2fb, #9bdcf0)',
  sesame: 'linear-gradient(155deg, #f3e8cf, #dcc48f)',
};

export function StepAllergies({ data, update }: MemberStepProps) {
  const { t } = useTranslation();
  const allAllergens = Object.keys(allergens) as Allergen[];
  const noAllergies = data.allergies.length === 0;

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.allergiesQuestion}
      </motion.h2>

      <motion.button
        variants={fadeRiseItem}
        type="button"
        onClick={() => update({ allergies: [] })}
        aria-pressed={noAllergies}
        // Scoped to background/border/shadow only, not `transition-all`: this element is also
        // animated by Framer Motion's own entrance (opacity/transform, set as inline styles),
        // and a CSS `transition-all` would re-ease those same properties on every frame Framer
        // updates them — the fight between the two engines is what made the button look like it
        // "settled late" after the rest of the step had already animated in.
        className={`flex items-center justify-center gap-2 rounded-2xl border-[2.5px] px-4 py-3.5 text-[15px] font-bold transition-[background-color,border-color,box-shadow] duration-200 ${
          noAllergies
            ? 'border-brand-forest bg-brand-forest text-white shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]'
            : 'border-border bg-surface text-text-secondary hover:border-brand-forest/40'
        }`}
      >
        {/* Opacity-only, not conditionally rendered: the icon keeps its layout space in both
            states so the label never shifts when the selection toggles. */}
        <Check size={18} strokeWidth={3} className={noAllergies ? 'opacity-100' : 'opacity-0'} />
        <span>{t.onboarding.noAllergies}</span>
      </motion.button>

      <motion.div variants={fadeRiseItem} className="grid grid-cols-3 gap-2.5">
        {allAllergens.map((allergen) => {
          const meta = allergens[allergen];
          const selected = data.allergies.includes(allergen);
          return (
            // A one-off tile rather than the shared <Chip>: each allergen carries its own
            // gradient (mirroring DIET_GRADIENT above), which Chip's fixed surface/primary
            // palette can't express. Selection still reads through the wizard's one
            // forest-green ring + check, matching the diet step's language exactly. A fixed
            // height plus a 2-line label clamp keeps all nine tiles the same size regardless
            // of how long each allergen's name is.
            <button
              key={allergen}
              type="button"
              onClick={() => update({ allergies: toggleInArray(data.allergies, allergen) })}
              aria-pressed={selected}
              className={`relative flex h-[104px] flex-col items-center justify-center gap-1.5 rounded-2xl border-[2.5px] p-2 text-center transition-all duration-200 ${
                selected ? 'shadow-[0_8px_18px_-8px_rgba(2,90,57,0.45)]' : 'shadow-sm hover:shadow-md'
              }`}
              style={{
                backgroundImage: ALLERGEN_GRADIENT[allergen],
                borderColor: selected ? 'var(--brand-forest)' : hexToRgba(meta.color, 0.3),
              }}
            >
              {selected && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-forest text-white">
                  <Check size={10} strokeWidth={3} />
                </span>
              )}
              <img
                src={ALLERGEN_ICON[allergen]}
                alt=""
                className="h-8 w-8 select-none object-contain"
                draggable={false}
              />
              <span className="line-clamp-2 text-xs font-bold leading-tight text-text-primary">
                {t.allergenLabels[ALLERGEN_LABEL_KEY[allergen]]}
              </span>
            </button>
          );
        })}
      </motion.div>
    </StepStage>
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

/** The plain multi-select pill for the hashimoto sub-panel's secondary choices (protocol phase,
 * reintroduced foods) — deliberately quieter than `HealthConditionTile` below: it already sits
 * inside a colored callout box, so a second layer of per-item color there would compete rather
 * than help. Forest-ring selection language stays consistent with the rest of the wizard. */
function ConditionPill({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`rounded-full border-2 px-4 py-2.5 text-sm font-bold transition-[background-color,border-color,box-shadow] duration-200 ${
        selected
          ? 'border-brand-forest bg-brand-forest text-white shadow-[0_6px_16px_-6px_rgba(2,90,57,0.45)]'
          : 'border-border bg-surface text-text-secondary hover:border-brand-forest/40'
      }`}
    >
      {label}
    </button>
  );
}

/** One gradient + border tint per condition — same 155deg pastel-to-mid family as the diet and
 * allergy steps, so the main condition list carries the same visual weight as those instead of
 * sitting flat and colorless next to them. */
const CONDITION_GRADIENT: Record<HealthCondition, string> = {
  hashimoto: 'linear-gradient(155deg, #d3f5ee, #93ded0)',
  diabetes: 'linear-gradient(155deg, #ece2fb, #c6a3f2)',
  hypertension: 'linear-gradient(155deg, #fde1de, #f7aca5)',
  'high-cholesterol': 'linear-gradient(155deg, #fdecd2, #f8cf8f)',
  celiac: 'linear-gradient(155deg, #dff6e2, #a8e3af)',
  ibs: 'linear-gradient(155deg, #ffe9cf, #ffcb8f)',
  gout: 'linear-gradient(155deg, #fbe3ef, #f3b8d6)',
  'kidney-disease': 'linear-gradient(155deg, #dcedff, #a3cdfb)',
};

const CONDITION_BORDER: Record<HealthCondition, string> = {
  hashimoto: 'rgba(13, 148, 136, 0.3)',
  diabetes: 'rgba(147, 51, 234, 0.28)',
  hypertension: 'rgba(220, 38, 38, 0.28)',
  'high-cholesterol': 'rgba(217, 119, 6, 0.3)',
  celiac: 'rgba(22, 130, 82, 0.28)',
  ibs: 'rgba(234, 88, 12, 0.28)',
  gout: 'rgba(219, 39, 119, 0.28)',
  'kidney-disease': 'rgba(37, 99, 235, 0.28)',
};

/** The main condition list's tile — same weight as the diet/allergy steps' colored options
 * (auto-width pill shape kept, since these labels vary a lot in length and a fixed grid would
 * force the longest ones, like "Sindrom iritabilnog crijeva", to wrap or truncate awkwardly).
 * The check is an inline leading glyph with reserved space rather than a corner badge, since a
 * corner badge can collide with short one-word labels like "Giht" on a narrow auto-width pill. */
function HealthConditionTile({
  label,
  selected,
  onClick,
  gradient,
  border,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
  gradient: string;
  border: string;
}) {
  return (
    // The checkmark is an absolutely-positioned badge pinned to the left edge, not an inline
    // leading glyph: an inline icon needs its layout space reserved at all times to avoid
    // reflow, which left every unselected pill visibly off-center (extra gap before the text,
    // none after). Absolute positioning gets the same "no reflow on toggle" guarantee without
    // consuming any of the pill's own flex space.
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`relative rounded-2xl border-2 px-4 py-2.5 text-sm font-bold text-text-primary transition-[border-color,box-shadow] duration-200 ${
        selected ? 'shadow-[0_8px_18px_-8px_rgba(2,90,57,0.45)]' : 'shadow-sm hover:shadow-md'
      }`}
      style={{ backgroundImage: gradient, borderColor: selected ? 'var(--brand-forest)' : border }}
    >
      {selected && (
        <span className="absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm">
          <Check size={10} strokeWidth={3} />
        </span>
      )}
      {label}
    </button>
  );
}

export function StepHealth({ data, update }: MemberStepProps) {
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
  const noConditions = data.healthConditions.length === 0;

  const toggleCondition = (condition: HealthCondition) => {
    const next = toggleInArray(data.healthConditions, condition);
    const patch: Partial<MemberOnboardingData> = { healthConditions: next };
    if (condition === 'hashimoto' && !next.includes('hashimoto')) {
      patch.hashimotoMode = undefined;
      patch.reintroducedFoods = [];
    }
    update(patch);
  };

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.healthQuestion}
      </motion.h2>

      <motion.button
        variants={fadeRiseItem}
        type="button"
        onClick={() => update({ healthConditions: [], hashimotoMode: undefined, reintroducedFoods: [] })}
        aria-pressed={noConditions}
        className={`flex items-center justify-center gap-2 rounded-2xl border-[2.5px] px-4 py-3.5 text-[15px] font-bold transition-[background-color,border-color,box-shadow] duration-200 ${
          noConditions
            ? 'border-brand-forest bg-brand-forest text-white shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]'
            : 'border-border bg-surface text-text-secondary hover:border-brand-forest/40'
        }`}
      >
        {/* Opacity-only, not conditionally rendered: keeps the icon's layout space reserved in
            both states so the label never shifts when the selection toggles. */}
        <Check size={18} strokeWidth={3} className={noConditions ? 'opacity-100' : 'opacity-0'} />
        <span>{t.onboarding.noConditions}</span>
      </motion.button>

      <motion.div variants={fadeRiseItem} className="flex flex-wrap gap-2.5">
        {allConditions.map((condition) => (
          <HealthConditionTile
            key={condition}
            label={t.conditionLabels[CONDITION_LABEL_KEY[condition]]}
            selected={data.healthConditions.includes(condition)}
            onClick={() => toggleCondition(condition)}
            gradient={CONDITION_GRADIENT[condition]}
            border={CONDITION_BORDER[condition]}
          />
        ))}
      </motion.div>

      {hasHashimoto && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="flex flex-col gap-3 rounded-2xl border-2 border-brand-secondary/25 bg-brand-secondary-light/70 p-3.5 shadow-sm"
        >
          <div>
            <p className="mb-2 text-sm font-medium text-text-secondary">
              {t.onboarding.hashimotoPhase}
            </p>
            <div className="flex gap-2">
              <ConditionPill
                label={t.onboarding.elimination}
                selected={data.hashimotoMode === 'strict'}
                onClick={() => update({ hashimotoMode: 'strict', reintroducedFoods: [] })}
              />
              <ConditionPill
                label={t.onboarding.maintenance}
                selected={data.hashimotoMode === 'moderate'}
                onClick={() => update({ hashimotoMode: 'moderate' })}
              />
            </div>
          </div>

          {data.hashimotoMode === 'moderate' && (
            <div>
              <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.reintroduce}</p>
              <div className="flex flex-wrap gap-2">
                {REINTRODUCTION_GROUPS.map((group) => (
                  <ConditionPill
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
        </motion.div>
      )}
    </StepStage>
  );
}

// --- Step 5: Pickiness -------------------------------------------------------

const PICKY_CATEGORY_ORDER: PickyCategory[] = ['vegetables', 'fruits', 'proteins', 'textures', 'spices'];

/** Three intensity levels, each with its own color (mirroring the diet/allergy steps' per-option
 * palette) and a rising-bar meter instead of an icon — a geometric "how picky" signal rather than
 * an emoji standing in for one, so the step needs no new icon assets. Selection still reads
 * through the wizard's one forest-green ring + check. */
const PICKINESS_LEVELS: {
  value: Pickiness;
  labelKey: 'notPicky' | 'littlePicky' | 'veryPicky';
  hintKey: 'normal' | 'picky' | 'veryPicky';
  level: 1 | 2 | 3;
  gradient: string;
  border: string;
  meter: string;
  hintColor: string;
}[] = [
  {
    value: 'normal',
    labelKey: 'notPicky',
    hintKey: 'normal',
    level: 1,
    gradient: 'linear-gradient(155deg, #e1f7e6, #aee8ba)',
    border: 'rgba(45, 159, 111, 0.35)',
    meter: '#2d9f6f',
    // Hint text is tinted from each card's own hue rather than a flat gray — gray reads as
    // low-contrast on a colored surface even when it technically passes, per the wizard's
    // established rule of tinting secondary text from the surface color, not graying it out.
    hintColor: '#1f6a4c',
  },
  {
    value: 'picky',
    labelKey: 'littlePicky',
    hintKey: 'picky',
    level: 2,
    gradient: 'linear-gradient(155deg, #fef3d9, #fbd88f)',
    border: 'rgba(217, 150, 42, 0.35)',
    meter: '#d97706',
    hintColor: '#8a5a09',
  },
  {
    value: 'very-picky',
    labelKey: 'veryPicky',
    hintKey: 'veryPicky',
    level: 3,
    gradient: 'linear-gradient(155deg, #fde3df, #f5b3a8)',
    border: 'rgba(220, 90, 70, 0.35)',
    meter: '#dc2626',
    hintColor: '#9c2f22',
  },
];

export function StepPickiness({ data, update }: MemberStepProps) {
  const { t } = useTranslation();

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.pickinessQuestion}
      </motion.h2>
      <motion.div variants={fadeRiseItem} className="flex flex-col gap-4">
        {PICKINESS_LEVELS.map((option) => {
          const selected = data.pickiness === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => update({ pickiness: option.value })}
              aria-pressed={selected}
              className={`relative flex min-h-[112px] items-center gap-4 rounded-2xl border-[2.5px] p-5 text-left transition-all duration-200 ${
                selected ? 'shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]' : 'shadow-sm hover:shadow-md'
              }`}
              style={{
                backgroundImage: option.gradient,
                borderColor: selected ? 'var(--brand-forest)' : option.border,
              }}
            >
              <div className="flex shrink-0 items-end gap-1" aria-hidden="true">
                {[1, 2, 3].map((bar) => (
                  <span
                    key={bar}
                    className="w-2 rounded-full"
                    style={{
                      height: 8 + bar * 5,
                      backgroundColor: bar <= option.level ? option.meter : 'rgba(255,255,255,0.6)',
                    }}
                  />
                ))}
              </div>
              <div className="flex-1">
                <p className="whitespace-nowrap text-[15px] font-bold text-text-primary">
                  {t.onboarding[option.labelKey]}
                </p>
                <p className="mt-0.5 text-sm font-medium" style={{ color: option.hintColor }}>
                  {t.onboarding.pickinessHints[option.hintKey]}
                </p>
              </div>
              {/* Opacity-only, not conditionally rendered: the badge keeps its layout space
                  reserved in both states, so the hint text next to it never re-wraps (and the
                  card never re-sizes) when the selection toggles. */}
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm transition-opacity duration-200 ${
                  selected ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <Check size={14} strokeWidth={3} />
              </span>
            </button>
          );
        })}
      </motion.div>
    </StepStage>
  );
}

// --- Step 5b: Disliked ingredients (shown only when the user isn't "not picky") --------

/** Whether the disliked-ingredients step applies and shouldn't be skipped during navigation. */
export function needsDislikedIngredientsStep(data: MemberOnboardingData): boolean {
  return data.pickiness !== 'normal';
}

export function StepDislikedIngredients({ data, update }: MemberStepProps) {
  const { t } = useTranslation();
  const loc = useLocalized();

  return (
    <StepStage>
      <motion.div variants={fadeRiseItem}>
        <h2 className="text-2xl font-bold text-text-primary">
          {t.onboarding.dislikedIngredientsQuestion}
        </h2>
        <p className="mt-2 text-sm text-text-secondary">{t.onboarding.dislikedIngredientsHint}</p>
      </motion.div>

      <motion.div variants={fadeRiseItem} className="flex flex-col gap-4">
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
      </motion.div>
    </StepStage>
  );
}

// --- Step 6: Goal -------------------------------------------------------------

/** Same per-option gradient + outline-icon language as the diet step, in the same 155deg
 * palette family as the rest of the wizard. Icon sizing (h-7) and the button's own padding
 * (p-4) intentionally match the plain <Card> row this replaces exactly, so the step doesn't
 * grow past what already fit in the sheet without scrolling. */
const GOAL_OPTIONS: {
  value: Goal;
  labelKey: keyof Translations['goalLabels'];
  icon: string;
  gradient: string;
  border: string;
}[] = [
  {
    value: 'lose-weight',
    labelKey: 'loseWeight',
    icon: iconWeighScale,
    gradient: 'linear-gradient(155deg, #dcedff, #a3cdfb)',
    border: 'rgba(37, 99, 235, 0.28)',
  },
  {
    value: 'maintain',
    labelKey: 'maintain',
    icon: iconScales,
    gradient: 'linear-gradient(155deg, #ece2fb, #c6a3f2)',
    border: 'rgba(147, 51, 234, 0.28)',
  },
  {
    value: 'gain-muscle',
    labelKey: 'gainMuscle',
    icon: iconMuscle,
    gradient: 'linear-gradient(155deg, #ffe9cf, #ffcb8f)',
    border: 'rgba(234, 88, 12, 0.28)',
  },
  {
    value: 'eat-healthier',
    labelKey: 'eatHealthier',
    icon: iconSalad,
    gradient: 'linear-gradient(155deg, #dff6e2, #a8e3af)',
    border: 'rgba(22, 130, 82, 0.28)',
  },
  {
    value: 'save-time',
    labelKey: 'saveTime',
    icon: iconBackInTime,
    gradient: 'linear-gradient(155deg, #fbe3ef, #f3b8d6)',
    border: 'rgba(219, 39, 119, 0.28)',
  },
  {
    // Fills the 3x2 grid's sixth cell and doubles as the option for anyone who genuinely isn't
    // sure yet — deliberately colorless (gray, not one of the five saturated goal hues) since
    // it isn't a real preference, and it doesn't touch the calorie target at all
    // (GOAL_CALORIE_ADJUSTMENT.unsure is 0, same as maintain/eat-healthier/save-time).
    value: 'unsure',
    labelKey: 'unsure',
    icon: iconIdk,
    gradient: 'linear-gradient(155deg, #eef0f2, #cfd6dd)',
    border: 'rgba(100, 116, 139, 0.3)',
  },
];

export function StepGoal({ data, update }: OwnerStepProps) {
  const { t } = useTranslation();

  return (
    <StepStage>
      <motion.h2 variants={fadeRiseItem} className="text-2xl font-bold text-text-primary">
        {t.onboarding.goalQuestion}
      </motion.h2>
      {/* Same 3x2 cell grid as the diet step, at the same card size — five real goals fill
          five cells and the sixth is simply left empty (not stretched or spanned into), so the
          grid reads as the identical shape as step 2 rather than an oddly-sized five-item one. */}
      <motion.div variants={fadeRiseItem} className="grid grid-cols-2 gap-3">
        {GOAL_OPTIONS.map((option) => {
          const selected = data.goal === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => update({ goal: option.value })}
              aria-pressed={selected}
              className={`relative flex flex-col items-center gap-2.5 rounded-2xl border-[2.5px] p-4 py-5 text-center transition-all duration-200 ${
                selected ? 'shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]' : 'shadow-sm hover:shadow-md'
              }`}
              style={{
                backgroundImage: option.gradient,
                borderColor: selected ? 'var(--brand-forest)' : option.border,
              }}
            >
              {selected && (
                <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm">
                  <Check size={12} strokeWidth={3} />
                </span>
              )}
              <img
                src={option.icon}
                alt=""
                className="h-14 w-14 select-none object-contain"
                draggable={false}
              />
              <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-text-primary">
                {t.goalLabels[option.labelKey]}
              </span>
            </button>
          );
        })}
      </motion.div>
    </StepStage>
  );
}

// --- Step 6b: Biometrics (feeds the calorie estimate) -----------------------

const SEX_OPTIONS: Sex[] = ['male', 'female', 'other'];

/** Same per-option gradient + outline-icon language as the diet/goal steps — an intensity
 * escalation (calm blue through to energetic red) rather than an arbitrary palette, since
 * these four levels are genuinely ordered low-to-high. */
const ACTIVITY_LEVEL_META: {
  value: ActivityLevel;
  icon: string;
  gradient: string;
  border: string;
}[] = [
  {
    value: 'sedentary',
    icon: iconSitting,
    gradient: 'linear-gradient(155deg, #dcedff, #a3cdfb)',
    border: 'rgba(37, 99, 235, 0.28)',
  },
  {
    value: 'light',
    icon: iconLightActivity,
    gradient: 'linear-gradient(155deg, #dff6e2, #a8e3af)',
    border: 'rgba(22, 130, 82, 0.28)',
  },
  {
    value: 'moderate',
    icon: iconModerateActivity,
    gradient: 'linear-gradient(155deg, #fef3d9, #fbd88f)',
    border: 'rgba(217, 150, 42, 0.3)',
  },
  {
    value: 'active',
    icon: iconVeryActive,
    gradient: 'linear-gradient(155deg, #fde1de, #f7aca5)',
    border: 'rgba(220, 90, 70, 0.3)',
  },
];

export function StepBiometrics({ data, update }: OwnerStepProps) {
  const { t } = useTranslation();

  // Age -> height -> weight are typed in sequence like a card's number/expiry/CVV fields, so
  // once one is "done" (see isNumberFieldComplete) focus jumps to the next; weight and the
  // calorie target below are each a sequence's last field, so they blur instead — closing the
  // on-screen keyboard rather than leaving it hanging open with nowhere useful to go.
  const heightRef = useRef<HTMLInputElement>(null);
  const weightRef = useRef<HTMLInputElement>(null);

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
    <StepStage>
      <motion.div variants={fadeRiseItem}>
        <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.biometricsQuestion}</h2>
        <p className="mt-2 text-sm text-text-secondary">{t.onboarding.biometricsHint}</p>
      </motion.div>

      <motion.div variants={fadeRiseItem}>
        <p className="mb-2 text-sm font-medium text-text-secondary">{t.onboarding.sexLabel}</p>
        <div className="flex gap-2">
          {SEX_OPTIONS.map((sex) => (
            <ConditionPill
              key={sex}
              label={t.onboarding.sexOptions[sex]}
              selected={data.sex === sex}
              onClick={() => update({ sex })}
            />
          ))}
        </div>
      </motion.div>

      <motion.div variants={fadeRiseItem} className="grid grid-cols-3 gap-3">
        <Input
          type="number"
          label={t.onboarding.ageLabel}
          value={data.age}
          onChange={(event) => {
            const age = Number(event.target.value) || 0;
            update({ age });
            if (isNumberFieldComplete(age, 100)) heightRef.current?.focus();
          }}
          min={13}
          max={100}
        />
        <Input
          ref={heightRef}
          type="number"
          label={t.onboarding.heightLabel}
          value={data.heightCm}
          onChange={(event) => {
            const heightCm = Number(event.target.value) || 0;
            update({ heightCm });
            if (isNumberFieldComplete(heightCm, 250)) weightRef.current?.focus();
          }}
          min={100}
          max={250}
        />
        <Input
          ref={weightRef}
          type="number"
          label={t.onboarding.weightLabel}
          value={data.weightKg}
          onChange={(event) => {
            const weightKg = Number(event.target.value) || 0;
            update({ weightKg });
            if (isNumberFieldComplete(weightKg, 300)) event.target.blur();
          }}
          min={30}
          max={300}
        />
      </motion.div>

      <motion.div variants={fadeRiseItem}>
        <p className="mb-2 text-sm font-medium text-text-secondary">
          {t.onboarding.activityLevelQuestion}
        </p>
        {/* A 2x2 grid at the exact same card size as the diet step's tiles (p-4 py-5, h-14
            icon) — now that the sheet scrolls instead of hard-capping height, these no longer
            need to be shrunk down to fit; they match the rest of the wizard's grids instead of
            being the one visibly smaller set of cards. The frequency hint (e.g. "3-5 times a
            week") stays dropped — the icon plus label already carries the distinction. */}
        <div className="grid grid-cols-2 gap-3">
          {ACTIVITY_LEVEL_META.map((option) => {
            const selected = data.activityLevel === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => update({ activityLevel: option.value })}
                aria-pressed={selected}
                className={`relative flex flex-col items-center gap-2.5 rounded-2xl border-[2.5px] p-4 py-5 text-center transition-all duration-200 ${
                  selected ? 'shadow-[0_10px_24px_-10px_rgba(2,90,57,0.5)]' : 'shadow-sm hover:shadow-md'
                }`}
                style={{
                  backgroundImage: option.gradient,
                  borderColor: selected ? 'var(--brand-forest)' : option.border,
                }}
              >
                {selected && (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm">
                    <Check size={12} strokeWidth={3} />
                  </span>
                )}
                <img
                  src={option.icon}
                  alt=""
                  className="h-14 w-14 select-none object-contain"
                  draggable={false}
                />
                <p className="line-clamp-2 text-[15px] font-bold leading-tight tracking-tight text-text-primary">
                  {t.onboarding.activityLevels[option.value].label}
                </p>
              </button>
            );
          })}
        </div>
      </motion.div>

      <motion.div
        variants={fadeRiseItem}
        className="rounded-2xl border-2 border-brand-forest/25 bg-brand-forest/[0.06] p-3.5 shadow-sm"
      >
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-forest">
          {t.onboarding.estimatedCalories}
        </p>
        <Input
          type="number"
          value={data.dailyCalorieTarget}
          onChange={(event) => {
            setOverridden(true);
            const dailyCalorieTarget = Number(event.target.value) || 0;
            update({ dailyCalorieTarget });
            if (isNumberFieldComplete(dailyCalorieTarget, 5000)) event.target.blur();
          }}
          min={1000}
          max={5000}
          step={50}
        />
        <p className="mt-2 text-xs text-text-secondary">{t.onboarding.calorieOverrideHint}</p>
      </motion.div>
    </StepStage>
  );
}

// --- Step 7: Household ---------------------------------------------------------

// One accent shared by both controls in this step (rather than a per-option hue for each meal
// count, which would read as a categorical difference between 2/3/4 meals when it's really just
// an ordinal quantity). Sage/forest, not the warm amber tried earlier — amber reads as a caution
// color on a "how many" question, where the wizard's own closing accent (the Finish button,
// every selection ring) reads as calm and intentional instead.
const HOUSEHOLD_GRADIENT = 'linear-gradient(155deg, #e6f4ea, #bfe0cb)';
const HOUSEHOLD_BORDER = 'rgba(2, 90, 57, 0.22)';

const MEAL_COUNTS = [3, 4, 5];

export function StepHousehold({ data, update }: OwnerStepProps) {
  const { t } = useTranslation();

  return (
    <StepStage>
      <motion.div variants={fadeRiseItem}>
        <h2 className="text-2xl font-bold text-text-primary">{t.onboarding.householdQuestion}</h2>
        <p className="mt-2 text-sm text-text-secondary">{t.onboarding.householdHint}</p>
      </motion.div>

      <motion.div
        variants={fadeRiseItem}
        className="rounded-2xl border-2 px-4 py-7 shadow-sm"
        style={{ backgroundImage: HOUSEHOLD_GRADIENT, borderColor: HOUSEHOLD_BORDER }}
      >
        <NumberStepper
          label={t.profile.numberOfPeople}
          value={data.numberOfPeople}
          onChange={(numberOfPeople) => update({ numberOfPeople })}
          min={1}
          max={12}
          buttonClassName="border-brand-forest/35 bg-white/50"
        />
      </motion.div>

      <motion.div variants={fadeRiseItem}>
        <p className="mb-2 text-sm font-medium text-text-secondary">
          {t.onboarding.mealsPerDayQuestion}
        </p>
        <div className="grid grid-cols-3 gap-2.5">
          {MEAL_COUNTS.map((count) => {
            const selected = data.mealsPerDay === count;
            return (
              <button
                key={count}
                type="button"
                onClick={() => update({ mealsPerDay: count })}
                aria-pressed={selected}
                className={`relative flex items-center justify-center rounded-2xl border-2 py-9 transition-[border-color,box-shadow] duration-200 ${
                  selected ? 'shadow-[0_8px_18px_-8px_rgba(2,90,57,0.45)]' : 'shadow-sm hover:shadow-md'
                }`}
                style={{
                  backgroundImage: HOUSEHOLD_GRADIENT,
                  borderColor: selected ? 'var(--brand-forest)' : HOUSEHOLD_BORDER,
                }}
              >
                {selected && (
                  <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-forest text-white shadow-sm">
                    <Check size={11} strokeWidth={3} />
                  </span>
                )}
                <span className="text-3xl font-extrabold text-text-primary">{count}</span>
              </button>
            );
          })}
        </div>
      </motion.div>
    </StepStage>
  );
}
