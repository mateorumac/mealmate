import { chromium } from 'playwright';

const outDir = process.env.OUT_DIR || '.';
const base = 'http://localhost:5173';
const profileId = 'smoke-profile-1';
const account = {
  email: 'smoke@example.com',
  createdAt: new Date().toISOString(),
  activeProfileId: profileId,
  profiles: [
    {
      id: profileId, name: 'Smoke', avatar: '🙂', allergies: [], intolerances: [], healthConditions: [],
      hashimotoMode: undefined, reintroducedFoods: [], dietaryPreference: 'omnivore', goal: 'maintain',
      sex: 'other', age: 30, heightCm: 170, weightKg: 70, activityLevel: 'moderate',
      dailyCalorieTarget: 2000, macroTargets: { protein: 120, carbs: 220, fat: 70 },
      swipeHistory: [], likedRecipeIds: [], dislikedRecipeIds: [],
      cuisinePreferences: [], flavorPreferences: [], preferredPrepTime: 30, pickiness: 'normal',
      dislikedIngredients: [], safeIngredients: [], hasCompletedSwipeOnboarding: true, swipeOnboardingCount: 5,
    },
  ],
  settings: { numberOfPeople: 2, mealsPerDay: 3, planStartDay: 0, locale: 'en' },
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

await page.goto(base + '/');
await page.evaluate((acc) => {
  localStorage.clear();
  localStorage.setItem('mealmate_accounts', JSON.stringify({ state: { accounts: [acc], activeEmail: acc.email }, version: 0 }));
}, account);

await page.goto(base + '/app/discover');
await page.waitForTimeout(600);

// Switch to Favorites tab
await page.click('text=Favorites');
await page.waitForTimeout(300);
await page.screenshot({ path: outDir + '/1-favorites-empty.png' });

// Open the Add Recipe FAB
await page.click('button[aria-label="Add Recipe"]');
await page.waitForTimeout(400);
await page.screenshot({ path: outDir + '/2-add-sheet-open.png' });

// Fill the form
await page.click('button[aria-label="Pizza"]');
await page.fill('input[placeholder="e.g. Grandma\'s vegetable soup"]', 'Smoke Test Soup');
const ingredientInputs = await page.$$('input[placeholder="Ingredient"]');
await ingredientInputs[0].fill('Carrot');
const amountInputs = await page.$$('input[placeholder="Amount"]');
await amountInputs[0].fill('2');
const unitInputs = await page.$$('input[placeholder="Unit"]');
await unitInputs[0].fill('pcs');
await page.fill('textarea[placeholder="Describe this step..."]', 'Chop and simmer everything.');
await page.screenshot({ path: outDir + '/3-form-filled.png' });

await page.click('button:has-text("Save Recipe")');
await page.waitForTimeout(500);
await page.screenshot({ path: outDir + '/4-my-recipes-list.png' });

// Open the custom recipe detail page
await page.click('text=Smoke Test Soup');
await page.waitForTimeout(700);
await page.screenshot({ path: outDir + '/5-recipe-detail.png' });

console.log('CONSOLE_ERRORS:', JSON.stringify(errors));
await browser.close();
console.log('done');
