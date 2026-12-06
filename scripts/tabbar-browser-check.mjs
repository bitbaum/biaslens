import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { source, report } from './fixtures/report.mjs';

// The phone tab bar (nav.sk-tabbar, fixed to the bottom below 48rem) must never
// cover what a reader needs: the primary Examine button at rest, and the last
// thing on a page once it is scrolled to the end. Measured in the real browser
// at 390x844 against the built app; no provider or database is needed.
const base = process.env.BROWSER_SMOKE_URL ?? 'http://127.0.0.1:3000';
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
const barTop = (page) =>
  page.locator('nav.sk-tabbar').evaluate((el) => el.getBoundingClientRect().top);
const bottomOf = (locator) => locator.evaluate((el) => el.getBoundingClientRect().bottom);
// Smooth scrolling is a page-wide default; a measurement must not read mid-animation.
const settle = async (page) => {
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
};
const numbers = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/api/analyze', (route) =>
    route.fulfill({ json: { ok: true, result: report } }),
  );
  await page.route('**/api/profile?*', (route) =>
    route.fulfill({ json: { ok: true, result: { status: 'none' } } }),
  );

  // 1. /analyze at rest, signed out: the Examine button is above the bar with no scrolling.
  await page.goto(base + '/analyze', { waitUntil: 'networkidle' });
  await settle(page);
  assert.equal(await page.evaluate(() => scrollY), 0);
  const examine = page.getByRole('button', { name: 'Examine', exact: true });
  const bar = await barTop(page);
  const button = await bottomOf(examine);
  numbers.push(`/analyze: Examine bottom ${button.toFixed(1)} <= bar top ${bar.toFixed(1)}`);
  assert.ok(button <= bar, `Examine button bottom ${button} is under the tab bar (top ${bar})`);
  const hit = await examine.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
  });
  assert.equal(hit, true, 'the Examine button receives a tap at rest');

  // 1b. Every line of the form is above the bar too: the hint under Examine sat 28px under it.
  const hint = page.getByText(/^An AI reading:/);
  const hintBottom = await bottomOf(hint);
  numbers.push(`/analyze: hint bottom ${hintBottom.toFixed(1)} <= bar top ${bar.toFixed(1)}`);
  assert.ok(hintBottom <= bar, `the hint under Examine (bottom ${hintBottom}) is under the bar`);

  // 2. The bar's height is the one token everything else uses.
  const heights = await page.evaluate(() => {
    const token = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--sk-tabbar-height'),
    );
    const nav = document.querySelector('nav.sk-tabbar').getBoundingClientRect().height;
    const spacer = document.querySelector('.sk-tabbar-spacer').getBoundingClientRect();
    return {
      token,
      nav,
      spacerHeight: spacer.height,
      spacerBottom: spacer.bottom + scrollY,
      docEnd: document.documentElement.scrollHeight,
    };
  });
  assert.ok(heights.token > 0, 'the tab bar height token is defined');
  assert.equal(heights.nav, heights.token, 'the bar is exactly the token height');
  assert.equal(heights.spacerHeight, heights.token, 'the end-of-page spacer is the token height');
  assert.ok(
    Math.abs(heights.spacerBottom - heights.docEnd) <= 1,
    'the spacer is the last thing on the page',
  );

  // 3. /analyze scrolled to the end: the footer's last line is clear of the bar.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const footer = page.locator('footer').last();
  const footerBottom = await bottomOf(footer);
  numbers.push(
    `/analyze end: footer bottom ${footerBottom.toFixed(1)} <= bar top ${bar.toFixed(1)}`,
  );
  assert.ok(footerBottom <= bar + 0.5, `footer bottom ${footerBottom} under the bar ${bar}`);

  // 4. A rendered reading (the same view /r/<id> serves): scrolled into view at
  // the end of the screen and to the end of the page, its last element clears the bar.
  await page.goto(base + '/analyze', { waitUntil: 'networkidle' });
  await settle(page);
  await page.getByRole('button', { name: 'Paste text', exact: true }).click();
  await page.getByLabel('Text to examine', { exact: true }).fill(source);
  await examine.click();
  const provenance = page.locator('details > summary', { hasText: 'How this reading was made' });
  await provenance.waitFor();
  await provenance.scrollIntoViewIfNeeded();
  await provenance.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  const summaryBottom = await bottomOf(provenance);
  numbers.push(
    `reading, block:end: provenance bottom ${summaryBottom.toFixed(1)} <= bar top ${bar.toFixed(1)}`,
  );
  assert.ok(
    summaryBottom <= bar,
    `"How this reading was made" ends at ${summaryBottom}, under the bar ${bar}`,
  );
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const last = await page.evaluate(() => {
    const items = [...document.querySelectorAll('body *')].filter(
      (el) =>
        !el.closest('nav.sk-tabbar') &&
        !el.matches('.sk-tabbar-spacer') &&
        !el.closest('[aria-hidden=true]') &&
        el.checkVisibility() &&
        el.getClientRects().length &&
        getComputedStyle(el).position !== 'fixed',
    );
    return Math.max(...items.map((el) => el.getBoundingClientRect().bottom));
  });
  numbers.push(
    `reading end: lowest element bottom ${last.toFixed(1)} <= bar top ${bar.toFixed(1)}`,
  );
  assert.ok(last <= bar + 0.5, `the last element ends at ${last}, under the bar ${bar}`);

  assert.deepEqual(errors, []);
  console.log('PASS tab bar clearance at 390x844\n  ' + numbers.join('\n  '));
} finally {
  await browser.close();
}
