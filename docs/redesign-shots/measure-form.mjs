import { chromium } from 'playwright';
const base = process.argv[2];
const out = process.argv[3];
const browser = await chromium.launch({
  executablePath: process.env.BROWSER_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
for (const lang of ['en-GB', 'de-CH', 'fr-CH']) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: lang,
    extraHTTPHeaders: { 'accept-language': lang },
  });
  const page = await ctx.newPage();
  await page.goto(base + '/analyze', { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto !important}' });
  const r = await page.evaluate(() => {
    const bar = document.querySelector('nav.sk-tabbar').getBoundingClientRect().top;
    const form = document.querySelector('main form');
    const last = [...form.querySelectorAll('*')]
      .filter((e) => e.checkVisibility() && e.getClientRects().length)
      .reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
    return {
      bar,
      formEnd: last,
      lang: document.documentElement.lang,
      h1: document.querySelector('h1').textContent,
      nav: [...document.querySelectorAll('nav.sk-tabbar a')].map((a) => a.textContent).join('|'),
    };
  });
  console.log(lang, JSON.stringify(r), r.formEnd <= r.bar ? 'PASS' : 'FAIL');
  if (lang !== 'fr-CH')
    await page.screenshot({
      path: `${out}/after-analyze-form-390${lang === 'de-CH' ? '-de' : ''}.png`,
    });
  await ctx.close();
}
await browser.close();
