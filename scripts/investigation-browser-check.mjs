import assert from 'node:assert/strict';
import { readFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
// The fictional reading (its source holds a long URL with no word breaks, as real ones do).
import { longReference, source, quote, report } from './fixtures/report.mjs';
const base = process.env.BROWSER_SMOKE_URL ?? 'http://127.0.0.1:3000';
const output = process.env.BROWSER_SMOKE_DIR;
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox'],
});
try {
  for (const width of [320, 390, 834, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    let requests = 0;
    let chatRequests = 0;
    let releaseResponse;
    const responseReady = new Promise((resolve) => {
      releaseResponse = resolve;
    });
    await page.route('**/api/analyze', async (route) => {
      requests++;
      if (requests === 1)
        return route.fulfill({
          status: 422,
          json: {
            ok: false,
            error: {
              code: 'SOURCE_UNAVAILABLE',
              message: 'The source could not be retrieved. Paste the text to continue.',
            },
          },
        });
      await responseReady;
      return route.fulfill({ json: { ok: true, result: report } });
    });
    await page.route('**/api/profile?*', async (route) =>
      route.fulfill({
        json: {
          ok: true,
          result: {
            status: 'found',
            profile: {
              qid: 'Q1',
              label: 'Fictional browser test',
              description: 'fictional newspaper used in tests',
              kind: 'outlet',
              facts: [
                {
                  property: 'P127',
                  values: [{ label: 'Example Media Group', qid: 'Q2' }],
                  source: 'https://www.wikidata.org/wiki/Q1#P127',
                },
              ],
              ownershipChain: [],
              wikidataUrl: 'https://www.wikidata.org/wiki/Q1',
              wikipedia: null,
            },
          },
        },
      }),
    );
    let rewriteRequest = null;
    await page.route('**/api/rewrite', async (route) => {
      rewriteRequest = route.request().postDataJSON();
      return route.fulfill({
        json: {
          ok: true,
          rewrite: {
            id: 'fixtureRew1',
            title: 'Traffic fell; the cause is open',
            text:
              'Traffic on West Street fell by 30 percent after a cycle lane opened.\n\nA nearby junction was closed at the same time.\n\n' +
              longReference,
            label:
              'Simulation · not written by The Guardian. Written by AI from this article’s facts.',
            simulated: true,
            factDiff: { total: 2, kept: 2, changed: [], dropped: [], added: [] },
            evidence: { investigationId: null, cited: [longReference], omitted: [longReference] },
            modelId: 'fixture',
            promptVersion: 'rewrite@1.2',
          },
        },
      });
    });
    let replyRequest = null;
    await page.route('**/api/replies', async (route) => {
      replyRequest = route.request().postDataJSON();
      return route.fulfill({
        status: 201,
        json: { ok: true, id: 'fixtureRep1', path: '/a/fixtureRep1' },
      });
    });
    await page.route('**/api/article-chat', async (route) => {
      chatRequests++;
      const request = route.request().postDataJSON();
      assert.equal(request.text, source);
      assert.equal(request.sourceDigest, report.origin.textSha256);
      assert.equal(request.outputLanguage, 'en');
      return route.fulfill({
        json: {
          ok: true,
          answer: 'The source reports lower traffic but notes concurrent roadworks.',
          sourceQuote: quote,
          sourceDigest: report.origin.textSha256,
        },
      });
    });
    await page.goto(base + '/analyze', { waitUntil: 'networkidle' });
    await page
      .getByLabel('Link to the article', { exact: true })
      .fill('https://example.test/article');
    await page.getByRole('button', { name: 'Examine', exact: true }).click();
    await page.locator('main [role=alert]').waitFor();
    await page
      .getByRole('button', { name: 'Paste the article text instead →', exact: true })
      .click();
    await page.getByLabel('Text to examine', { exact: true }).fill(source);
    await page.getByRole('button', { name: 'Examine', exact: true }).click();
    await page.getByRole('button', { name: 'Examining…', exact: true }).waitFor();
    assert.equal(await page.getByLabel('Text to examine', { exact: true }).isDisabled(), true);
    releaseResponse();
    // The findings come first; the headline sits in the full reading, a folded section.
    await page.locator('#full-reading > h3 > button').click();
    await page
      .getByRole('heading', { name: report.report.insight.headline, exact: true })
      .waitFor();
    await page.locator('mark[data-annotations~="a-d1"]').first().click();
    await page
      .getByRole('complementary', { name: 'Why it is marked' })
      .getByText('Causal leap')
      .waitFor();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await page.getByRole('button', { name: 'Numbers 1' }).click();
    await page.getByText('No source named').first().waitFor();
    await page.getByRole('button', { name: 'Fictional browser test', exact: true }).click();
    const profile = page.getByRole('dialog', { name: 'About Fictional browser test' });
    await profile.getByText('Example Media Group').waitFor();
    await profile.getByText('Owned by').waitFor();
    await profile.getByRole('button', { name: 'Close', exact: true }).click();
    await page.locator('#rewrite > h3 > button').click();
    await page.getByRole('button', { name: 'As an outlet', exact: true }).click();
    await page.getByLabel('Outlet').selectOption('guardian');
    await page.getByRole('button', { name: 'Write it', exact: true }).click();
    await page.getByText('Simulation · not written by The Guardian.', { exact: false }).waitFor();
    await page.getByText('2 of 2 facts from the original kept.').waitFor();
    // Check the actual boxes, including the independently scrolling original.
    // A body overflow backstop or clipped child must not make this pass.
    const assertRewriteFits = async () => {
      const overflow = await page.locator('#report-studio').evaluate((root) =>
        [root, ...root.querySelectorAll('*')]
          .filter((el) => el.getClientRects().length && el.clientWidth > 0)
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.left < -1 || box.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1
            );
          })
          .map((el) => `${el.tagName}.${el.className}`),
      );
      assert.deepEqual(overflow, [], 'rewrite content overflows at ' + width);
    };
    await assertRewriteFits();
    await page.locator('#report-studio summary').click();
    await assertRewriteFits();
    if (width <= 720) {
      await page
        .locator('#report-studio')
        .getByRole('button', { name: 'Original', exact: true })
        .click();
      await assertRewriteFits();
      await page
        .locator('#report-studio')
        .getByRole('button', { name: 'Rewrite', exact: true })
        .click();
    }
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
    await page.getByRole('button', { name: 'Copy the text', exact: true }).click();
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      'Simulation · not written by The Guardian. Written by AI from this article’s facts.\n\n' +
        'Traffic fell; the cause is open\n\n' +
        'Traffic on West Street fell by 30 percent after a cycle lane opened.\n\n' +
        'A nearby junction was closed at the same time.\n\n' +
        longReference,
    );
    if (output) {
      mkdirSync(output, { recursive: true });
      // Capture a real viewport. An element screenshot of a tall article can
      // paint sticky chrome halfway through the stitched reading column.
      await page.locator('#report-studio').evaluate((el) => {
        document.activeElement?.blur();
        window.scrollTo({
          top: el.getBoundingClientRect().top + scrollY - 88,
          behavior: 'instant',
        });
      });
      await page.screenshot({ path: `${output}/rewrite-result-${width}.png` });
    }
    assert.deepEqual(rewriteRequest.voice, { kind: 'outlet', outlet: 'guardian' });
    assert.equal(rewriteRequest.text, source);
    await page.getByRole('button', { name: 'Send a reply', exact: true }).click();
    await page.getByRole('button', { name: /The author or paper/ }).click();
    await page.getByLabel('Your name (optional)').fill('Ana');
    await page.getByRole('button', { name: 'Create the reply link', exact: true }).click();
    await page.getByRole('button', { name: 'Share', exact: true }).waitFor();
    assert.deepEqual(replyRequest, {
      reportId: 'fixtureRpt1',
      parentReplyId: null,
      occasion: 'author',
      length: 'brief',
      blocks: ['findings', 'questions'],
      senderName: 'Ana',
      note: null,
      rewriteId: null,
    });
    assert.match(await page.locator('pre').first().innerText(), /\/a\/fixtureRep1$/);
    await page.getByRole('link', { name: 'Claims', exact: true }).click();
    assert.match(page.url(), /#report-claims$/);
    await page.locator('#ask > h3 > button').click();
    await page.getByRole('button', { name: 'What is the article’s main argument?' }).click();
    await page
      .getByText('The source reports lower traffic but notes concurrent roadworks.', {
        exact: true,
      })
      .waitFor();
    await page.getByText(`Exact passage from “${report.report.title}”`, { exact: true }).waitFor();
    await page
      .getByRole('textbox', { name: 'Ask a question about this article' })
      .fill('What evidence is missing?');
    await page.getByRole('button', { name: 'Ask', exact: true }).click();
    await page.locator('.ck-turn-user').filter({ hasText: 'What evidence is missing?' }).waitFor();
    assert.equal(chatRequests, 2);
    const downloadPromise = page.waitForEvent('download');
    await page.locator('details > summary', { hasText: 'How this reading was made' }).click();
    await page
      .getByRole('button', { name: 'For developers: the report as JSON', exact: true })
      .click();
    const download = await downloadPromise;
    const exported = JSON.parse(readFileSync(await download.path(), 'utf8'));
    assert.equal(exported.sourceText, source);
    assert.equal(exported.origin.textSha256, report.origin.textSha256);
    assert.equal(exported.independentlyVerified, false);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    if (output) {
      mkdirSync(output, { recursive: true });
      await page.evaluate(() => {
        document.activeElement?.blur();
        window.scrollTo(0, 0);
      });
      await page.screenshot({ path: `${output}/analysis-result-${width}.png`, fullPage: true });
    }
    await page.goto(base + '/debates', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Try an example', exact: true }).click();
    await page.getByRole('button', { name: 'Analyse transcript', exact: true }).click();
    await page.getByRole('region', { name: 'Transcript airtime results' }).waitFor();
    assert.ok(
      (await page.getByRole('region', { name: 'Transcript airtime results' }).innerText()).includes(
        'not proven interruptions',
      ),
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    if (output)
      await page.evaluate(() => {
        document.activeElement?.blur();
        window.scrollTo(0, 0);
      });
    if (output)
      await page.screenshot({ path: `${output}/conversation-result-${width}.png`, fullPage: true });
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log(
    'User flows passed: source recovery, analysis loading, exact article passages, report export, article chat starters/follow-ups, and transcript results at phone/desktop widths. Model responses are labelled test fixtures; no model calls were made.',
  );
} finally {
  await browser.close();
}
