import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto('http://localhost:5183/');
const delays = [0, 120, 280, 500, 900];
for (const d of delays) {
  await page.waitForTimeout(d === 0 ? 0 : d - (delays[delays.indexOf(d) - 1] ?? 0));
  await page.screenshot({ path: `${process.argv[2]}-${d}.png` });
}
await browser.close();
