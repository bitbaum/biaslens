import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const chrome = read('src/app/_components/Chrome.tsx') + read('src/app/_components/Footer.tsx');
const layout = read('src/app/layout.tsx');
const packageJson = JSON.parse(read('package.json'));
const shell = read('src/app/_components/Chrome.module.css');
const globals = read('src/app/globals.css') + read('src/app/theme.css');
const home = read('src/app/page.tsx');
const homeCss = read('src/app/today.module.css');
const method = read('src/app/methodology/page.tsx');
const analyze = read('src/app/analyze/AnalyzeWorkspace.tsx');
const analyzeCss = read('src/app/analyze/analyze.module.css');
const messages = JSON.parse(read('messages/en.json'));

function color(name) {
  const match = globals.match(new RegExp('^\\s*' + name + ':\\s*(#[0-9a-fA-F]{6});', 'm'));
  assert.ok(match, 'missing palette primitive ' + name);
  const hex = match[1];
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((x) => {
    const channel = x / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(first, second) {
  const x = luminance(first);
  const y = luminance(second);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

test('core text/action palette passes WCAG AA normal-text contrast', () => {
  const pairs = [
    ['--primitive-accent-600', '--primitive-white'],
    ['--primitive-ink-900', '--primitive-paper'],
    ['--primitive-slate-600', '--primitive-paper'],
    ['--primitive-slate-600', '--primitive-white'],
  ];
  for (const [foreground, background] of pairs) {
    const ratio = contrast(color(foreground), color(background));
    assert.ok(ratio >= 4.5, foreground + ' on ' + background + ' is ' + ratio.toFixed(2) + ':1');
  }
});

test('every public route uses the same navigational frame and one skip target', () => {
  for (const [name, content] of [
    ['home', home],
    ['method', method],
    ['analysis', analyze],
  ]) {
    assert.doesNotMatch(content, /<SiteHeader|<SiteFooter/, name + ' inherits the root shell');
    assert.match(content, /id="main-content"/, name + ' must expose skip destination');
    assert.doesNotMatch(content, /<nav className=\{styles\.nav\}/, name + ' duplicates the header');
  }
  assert.match(layout, /<SiteHeader/);
  assert.match(layout, /<SiteFooter/);
  assert.match(chrome, /SiteMasthead/);
  assert.match(chrome, /mainId="main-content"/);
  assert.doesNotMatch(chrome, /<header|<nav|<footer/);
});

test('installed shared composition supplies the controls and frames are not duplicated', () => {
  const require = createRequire(import.meta.url);
  const composition = readFileSync(
    require.resolve('@bitbaum/design-tokens/composition.css'),
    'utf8',
  );
  for (const role of ['.bb-frame', '.bb-control', '.bb-button', ':focus-visible']) {
    assert.ok(composition.includes(role), 'installed composition is missing ' + role);
  }
  const rules = composition.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(rules, /(^|})\s*(?:html|body|:root)\s*[{,]/m);
  assert.match(layout, /@bitbaum\/design-tokens\/tokens\.css/);
  assert.match(layout, /@bitbaum\/sitekit\/styles\.css/);
  assert.match(layout, /@bitbaum\/design-tokens\/composition\.css/);
  assert.ok(
    layout.indexOf("'./globals.css'") < layout.indexOf('composition.css'),
    'low-specificity controls must load after the app reset',
  );
  for (const role of ['--bb-action-bg', '--bb-action-fg', '--bb-line', '--bb-focus']) {
    assert.ok(globals.includes(role + ':'), 'missing semantic mapping ' + role);
  }
  assert.match(chrome, /@bitbaum\/sitekit\/react/);
  assert.match(method, /bb-frame/);
  assert.match(analyze, /bb-frame/);
  assert.doesNotMatch(shell, /\.frame,\s*\.footerFrame\s*\{/);
});

test('choices and buttons share anatomy, while editorial character stays local', () => {
  assert.ok(packageJson.dependencies['@bitbaum/sitekit']);
  assert.doesNotMatch(shell, /\.nav|\.header|\.footer/);
  assert.match(analyze, /bb-choice-row/);
  assert.match(analyze, /bb-control/);
  assert.match(analyzeCss, /min-height:\s*52px/);
  assert.match(home, /<HeroSection/);
  // The hero's words are in the message files, in the reader's language.
  // Changed on purpose 6 Dec 2026 (owner: "maybe something like question the media").
  assert.equal(messages.site.home.statement, 'Question the news.');
  assert.match(home, /copy\.statement/);
  assert.match(home, /action="\/analyze"/);
  assert.match(homeCss, /@media \(max-width: 420px\)/);
  assert.match(homeCss, /grid-template-columns:\s*1fr/);
  assert.match(globals, /--font-editorial/);
});

test('the home page has one primary action and the analyze form keeps touch-safe actions', () => {
  // The home page's only primary action is the Examine form in the hero.
  assert.ok(home.indexOf('<HeroSection') < home.indexOf('<ExamineForm'));
  assert.doesNotMatch(home, /bb-button--primary/);
  assert.match(analyzeCss, /\.submit\s*\{\s*min-height:\s*48px/);
  assert.match(analyzeCss, /\.exportBtn\s*\{\s*min-height:\s*44px/);
});

test('a settings option is a 44px tap target, its label wrapping the radio', () => {
  const settings = read('src/app/settings/SettingsForm.tsx');
  const settingsCss = read('src/app/settings/settings.module.css');
  assert.match(
    settings,
    /<label key=\{size\} className=\{styles\.choice\}>\s*<input\s+type="radio"/,
  );
  assert.match(settingsCss, /\.choice\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/);
});

test('focus and reduced motion are explicit, not browser-dependent promises', () => {
  assert.match(globals, /a:focus-visible/);
  assert.match(globals, /button:focus-visible/);
  assert.match(globals, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(homeCss, /@media \(prefers-reduced-motion: reduce\)/);
});

function stylesUnder(directory) {
  return readdirSync(new URL('../' + directory, import.meta.url), { withFileTypes: true }).flatMap(
    (entry) => {
      const path = directory + '/' + entry.name;
      return entry.isDirectory() ? stylesUnder(path) : path.endsWith('.module.css') ? [path] : [];
    },
  );
}
test('component styles consume palette roles rather than introducing colours', () => {
  for (const path of stylesUnder('src/app')) {
    assert.doesNotMatch(
      read(path),
      /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\(/,
      path + ' introduces a colour outside the theme',
    );
    assert.doesNotMatch(
      read(path),
      /(?:linear|radial)-gradient\(/,
      path + ' introduces a decorative gradient',
    );
  }
});
test('application typography is governed by shared roles', () => {
  // Tools keep the sans display; the serif is opted into by .editorial only.
  assert.match(globals, /:root\s*\{[^}]*--font-display:\s*var\(--font-sans\)/);
  assert.match(globals, /--type-page-title:/);
  // /workspace became /tools (6 Dec 2026); the public pages' shared kit is the witness now.
  const kit = read('src/app/_components/editorial/editorial.module.css');
  assert.match(kit, /font:\s*var\(--type-page-title\)/);
  assert.match(kit, /font:\s*var\(--type-section-title\)/);
  assert.match(read('src/app/account/account.css'), /font:\s*var\(--type-page-title\)/);
  assert.match(read('src/app/_components/Footer.tsx'), /groups=/);
});

test('product roles load after package defaults so account colours cannot drift', () => {
  assert.ok(layout.indexOf("'./theme.css'") > layout.indexOf("'@bitbaum/accountkit/styles.css'"));
  assert.ok(layout.indexOf("'./theme.css'") > layout.indexOf("'@bitbaum/bip-kit/styles.css'"));
  assert.match(read('src/app/theme.css'), /--acct-action:\s*var\(--color-text\)/);
});

test('a link drawn as a button keeps the button text colour over the link reset', () => {
  // design-tokens styles .bb-button--primary inside :where(), so the app's
  // `a { color: inherit }` beat it and a primary link-button read dark on dark.
  const plain = globals.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(plain, /^a \{\s*color: inherit;/m, 'the link reset this guards against moved');
  assert.match(plain, /a\.bb-button--primary[^{]*\{\s*color: var\(--bb-action-fg/);
  assert.match(plain, /a\.bb-button--secondary[^{]*\{\s*color: var\(--bb-action-bg/);
});

test('the fixed bottom tab bar has one height and never covers the end of a page', () => {
  const plain = globals.replace(/\/\*[\s\S]*?\*\//g, '');
  // One token, defined once, no fallback guess anywhere.
  assert.match(plain, /:root\s*\{[^}]*--sk-tabbar-height:\s*\d+px/);
  assert.equal(/var\(--sk-tabbar-height\s*,/.test(plain), false, 'no fallback for the token');
  const rule = plain.match(/@media \(max-width: 47\.999rem\)\s*\{[\s\S]*?\n\}\n/);
  assert.ok(rule, 'a rule below the tab bar breakpoint (48rem)');
  // The bar is exactly the token (plus the inset), and focus scrolls clear of it.
  assert.match(
    rule[0],
    /\.sk-tabbar\s*\{[^}]*height:\s*calc\(var\(--sk-tabbar-height\)\s*\+\s*env\(safe-area-inset-bottom\)\)/,
  );
  assert.match(rule[0], /scroll-padding-bottom:[^;]*--sk-tabbar-height[^;]*safe-area-inset-bottom/);
  // The page's end-of-page room is sitekit's spacer, rendered after the footer.
  const layout = read('src/app/layout.tsx');
  assert.ok(
    layout.indexOf('<SiteTabs') > layout.indexOf('<SiteFooter'),
    'the tab bar follows the footer',
  );
  assert.equal(
    /<SiteTabBar/.test(read('src/app/_components/Chrome.tsx').split('export function SiteTabs')[0]),
    false,
  );
});

test('the serif display face exists only inside .editorial', () => {
  // design-contract.md: editorial public pages, house tools, never mixed.
  const theme = read('src/app/theme.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...theme.matchAll(/([^{}]+)\{([^}]*)\}/g)];
  for (const [, selector, body] of rules) {
    if (/var\(--font-editorial-display\)/.test(body))
      assert.equal(
        selector.trim(),
        '.editorial',
        'the serif is used outside .editorial: ' + selector.trim(),
      );
  }
  assert.match(theme, /--font-editorial-display:\s*'Instrument Serif'/);
  for (const path of stylesUnder('src/app')) {
    assert.doesNotMatch(
      read(path),
      /Instrument Serif|--font-editorial-display/,
      path + ' names the serif itself',
    );
  }
  // The public pages that opt in.
  for (const [name, content] of [
    ['home', home],
    ['about', read('src/app/about/page.tsx')],
    ['method', method],
  ]) {
    assert.match(content, /className=\{?[`'"][^`'"]*\beditorial\b/, name + ' is an editorial page');
  }
  assert.doesNotMatch(
    analyze,
    /\beditorial\b/,
    'the examination tool stays in the house direction',
  );
});

test('the only gradient is the photograph scrim, built from the --scrim role', () => {
  const sheet = (read('src/app/globals.css') + read('src/app/theme.css')).replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  const rules = [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const withGradient = rules.filter(([, , body]) => /gradient\(/.test(body));
  assert.ok(withGradient.length > 0, 'the scrim is defined');
  for (const [, selector, body] of withGradient) {
    assert.equal(
      selector.trim(),
      '.photo-scrim',
      'a gradient outside the scrim: ' + selector.trim(),
    );
    for (const color of body.match(/hsla?\([^)]*\)/g) ?? [])
      assert.match(
        color,
        /^hsl\(var\(--scrim\)/,
        'the scrim fades into the page colour only: ' + color,
      );
  }
  assert.match(sheet, /--scrim:\s*var\(--surface-page\)/);
  assert.match(sheet, /\.photo-treated\s*\{[^}]*filter:\s*var\(--photo-filter\)/);
  // Pages use the treatment, never their own.
  assert.match(home, /photo-scrim/);
});

test('night is its own palette with AA text, never inverted colours', () => {
  const pairs = [
    ['--primitive-night-ink', '--primitive-night-page'],
    ['--primitive-night-muted', '--primitive-night-page'],
    ['--primitive-night-muted', '--primitive-night-surface'],
    ['--primitive-night-accent', '--primitive-night-page'],
    ['--primitive-night-page', '--primitive-night-ink'],
  ];
  for (const [foreground, background] of pairs) {
    const ratio = contrast(color(foreground), color(background));
    assert.ok(ratio >= 4.5, foreground + ' on ' + background + ' is ' + ratio.toFixed(2) + ':1');
  }
  assert.match(globals, /@media \(prefers-color-scheme: dark\)/);
  assert.doesNotMatch(globals, /filter:\s*invert/);
});

test('no page links to the private repository', () => {
  // GitHub answers 404 to a signed-out visitor; every footer link must answer 200.
  const pages = (dir) =>
    readdirSync(new URL('../' + dir, import.meta.url), { withFileTypes: true }).flatMap((entry) => {
      const path = dir + '/' + entry.name;
      return entry.isDirectory()
        ? pages(path)
        : /\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)
          ? [path]
          : [];
    });
  for (const path of [...pages('src/app'), 'src/lib/config/routes.ts']) {
    assert.doesNotMatch(
      read(path),
      /github\.com\/bitbaum\/biaslens/,
      path + ' links to the private repository',
    );
  }
});
