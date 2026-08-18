import { chromium } from 'playwright';
const outDir = process.env.OUT_DIR;
const base = 'http://localhost:5183';
const profileId = 'profile-demo-1';
const account = {
  email: 'demo@example.com', createdAt: new Date().toISOString(), activeProfileId: profileId,
  profiles: [{
    id: profileId, name: 'Ana', avatar: '👩🏼', allergies: [], intolerances: [], healthConditions: [],
    hashimotoMode: undefined, reintroducedFoods: [], dietaryPreference: 'omnivore', goal: 'maintain',
    sex: 'female', age: 30, heightCm: 170, weightKg: 65, activityLevel: 'moderate',
    dailyCalorieTarget: 2000, macroTargets: { protein: 120, carbs: 220, fat: 70 },
    swipeHistory: [], likedRecipeIds: [], dislikedRecipeIds: [],
    cuisinePreferences: [], flavorPreferences: [], preferredPrepTime: 30, pickiness: 'normal',
    dislikedIngredients: [], safeIngredients: [], hasCompletedSwipeOnboarding: true, swipeOnboardingCount: 0,
  }],
  settings: { numberOfPeople: 2, mealsPerDay: 3, planStartDay: 0, locale: 'hr' },
};
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(base + '/');
await page.evaluate((acc) => {
  localStorage.clear();
  localStorage.setItem('mealmate_accounts', JSON.stringify({ state: { accounts: [acc], activeEmail: acc.email }, version: 0 }));
}, account);
const recipeId = await page.evaluate(async () => {
  const res = await fetch('/src/data/recipes.json');
  const data = await res.json();
  const list = Array.isArray(data) ? data : Object.values(data);
  return list[10].id;
});
await page.goto(base + '/recipe/' + recipeId);
await page.waitForTimeout(700);
await page.screenshot({ path: outDir + '/rings-hr.png' });

// zoom into just the rings row
const ringsEl = await page.$('.grid-cols-4');
await ringsEl.screenshot({ path: outDir + '/rings-hr-closeup.png' });

await browser.close();
console.log('done');
