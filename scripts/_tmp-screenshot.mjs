import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

// Mid-animation frame (things should already be settling/in place).
await page.goto('http://localhost:5183/', { waitUntil: 'networkidle' });
await page.waitForTimeout(150);
await page.screenshot({ path: process.argv[2] });

// Fully settled frame.
await page.waitForTimeout(1500);
await page.screenshot({ path: process.argv[3] });

console.log(errors.length ? JSON.stringify(errors) : 'No console errors');
await browser.close();
