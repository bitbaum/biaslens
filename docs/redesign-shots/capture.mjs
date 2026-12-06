// Before/after screenshots for the redesign PR. Not shipped (outside public/).
// Usage: node docs/redesign-shots/capture.mjs <before|after> [base]
// /api/analyze is answered from the browser-check fixture: no model is called.
import { chromium } from 'playwright';
import { report } from '../../scripts/fixtures/report.mjs';

const [phase = 'after', base = 'http://127.0.0.1:3000'] = process.argv.slice(2);
const out = new URL('.', import.meta.url).pathname;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  for (const [w, h] of [
    [390, 844],
    [1280, 800],
  ]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.route('**/api/analyze', (route) =>
      route.fulfill({ json: { ok: true, result: report } }),
    );
    await page.route('**/api/profile?*', (route) =>
      route.fulfill({ json: { ok: true, result: { status: 'none' } } }),
    );
    await page.goto(base + '/', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${out}${phase}-home-${w}.png`, fullPage: true });
    await page.screenshot({
      path: `${out}${phase}-header-${w}.png`,
      clip: { x: 0, y: 0, width: w, height: 120 },
    });
    await page.goto(base + '/analyze?u=' + encodeURIComponent('https://example.test/news/lane'), {
      waitUntil: 'networkidle',
    });
    await page.locator('article').first().waitFor({ timeout: 20_000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${out}${phase}-analyze-${w}.png`, fullPage: true });
    await page.close();
    console.log('captured', phase, w);
  }
} finally {
  await browser.close();
}
