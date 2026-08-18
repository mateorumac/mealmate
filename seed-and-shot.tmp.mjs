import { chromium } from 'playwright';

const today = new Date().toISOString().slice(0, 10);
const profileId = 'seed-profile-1';
const email = 'seed@test.local';
const planId = 'seed-plan-1';

function makeAccount(goal) {
  return {
    email,
    createdAt: new Date().toISOString(),
    activeProfileId: profileId,
    profiles: [
      {
        id: profileId,
        name: 'Mateo',
        avatar: '🙂',
        allergies: [],
        intolerances: [],
        healthConditions: [],
        hashimotoMode: undefined,
        reintroducedFoods: [],
        dietaryPreference: 'omnivore',
        goal: 'maintain',
        sex: 'other',
        age: 30,
        heightCm: 170,
        weightKg: 70,
        activityLevel: 'moderate',
        dailyCalorieTarget: goal,
        macroTargets: { protein: 120, carbs: 220, fat: 70 },
        swipeHistory: [],
        likedRecipeIds: [],
        dislikedRecipeIds: [],
        cuisinePreferences: [],
        flavorPreferences: [],
        preferredPrepTime: 30,
        pickiness: 'normal',
        dislikedIngredients: [],
        safeIngredients: [],
        hasCompletedSwipeOnboarding: true,
        swipeOnboardingCount: 5,
      },
    ],
    settings: { numberOfPeople: 2, mealsPerDay: 3, planStartDay: 0, locale: process.env.SEED_LOCALE || 'en' },
  };
}

const plan = {
  id: planId,
  profileId,
  weekStartDate: today,
  createdAt: new Date().toISOString(),
  days: [
    {
      date: today,
      meals: [
        { id: 'm1', recipeId: 'sp-1095851', mealType: 'breakfast', servings: 1, locked: false },
        { id: 'm2', recipeId: 'sp-1005368', mealType: 'lunch', servings: 1, locked: true },
        { id: 'm3', recipeId: 'sp-1095683', mealType: 'dinner', servings: 1, locked: false },
      ],
    },
  ],
};

const goal = Number(process.env.SEED_GOAL || 1830);
const accountsState = JSON.stringify({ state: { accounts: [makeAccount(goal)], activeEmail: email }, version: 0 });
const plansState = JSON.stringify({ state: { plans: [plan], activePlanId: planId }, version: 0 });

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 430, height: 932 } });
const page = await context.newPage();

await page.goto('http://localhost:5175/');
await page.evaluate(([a, p]) => {
  localStorage.setItem('mealmate_accounts', a);
  localStorage.setItem('mealmate_plans', p);
}, [accountsState, plansState]);

await page.goto('http://localhost:5175/app/plan');
await page.waitForTimeout(1500);
const outPath = process.env.SEED_OUT || 'C:/Users/mateo/AppData/Local/Temp/claude/d--personal-saas-meals/eddb92fc-fb4d-4967-b186-429a71f37cf2/scratchpad/plan-page.png';
await page.screenshot({ path: outPath });

const errors = [];
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
console.log('URL:', page.url());
console.log('Console errors so far:', errors);

await browser.close();
