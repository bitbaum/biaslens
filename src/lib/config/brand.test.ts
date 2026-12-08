import { describe, expect, it } from 'vitest';

import { DEFAULTS, buildBrand, userAgent } from './brand';

describe('buildBrand: public identity can change without a repo rename', () => {
  it('uses the owner-selected defaults when no public identity has been set', () => {
    expect(buildBrand({})).toEqual({
      name: 'BiasLens',
      mark: 'B/L',
      logoPath: null,
      siteOrigin: null,
      domain: 'biaslens.orangecat.ch',
      tagline: DEFAULTS.tagline,
      description: DEFAULTS.description,
      contact: 'cato@orangecat.ch',
    });
  });

  it('changes name, mark, logo and domain through one seam', () => {
    expect(
      buildBrand({
        NEXT_PUBLIC_PRODUCT_NAME: 'The Inquiry',
        NEXT_PUBLIC_PRODUCT_MARK: 'TI',
        NEXT_PUBLIC_PRODUCT_LOGO: '/brand/new-mark.svg',
        NEXT_PUBLIC_SITE_URL: 'https://example.org',
      }),
    ).toMatchObject({
      name: 'The Inquiry',
      mark: 'TI',
      logoPath: '/brand/new-mark.svg',
      siteOrigin: 'https://example.org',
      domain: 'example.org',
    });
  });

  it('names the public address, never a local one', () => {
    expect(buildBrand({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }).domain).toBe(
      'biaslens.orangecat.ch',
    );
  });

  it('identifies itself to the sites it fetches from by the same name and address', () => {
    const brand = buildBrand({
      NEXT_PUBLIC_PRODUCT_NAME: 'The Inquiry',
      NEXT_PUBLIC_SITE_URL: 'https://inquiry.example',
    });
    expect(userAgent(undefined, brand)).toBe('The Inquiry/1.0 (+https://inquiry.example)');
    expect(userAgent('profile claim check', brand)).toBe(
      'The Inquiry/1.0 (+https://inquiry.example; profile claim check)',
    );
  });

  it('never imports an arbitrary external logo or accepts a fake canonical domain', () => {
    const brand = buildBrand({
      NEXT_PUBLIC_PRODUCT_LOGO: 'https://tracker.example/icon.svg',
      NEXT_PUBLIC_SITE_URL: 'https://name:password@example.org/path',
    });
    expect(brand.logoPath).toBeNull();
    expect(brand.siteOrigin).toBeNull();
  });

  it('preserves local development and bounds unexpectedly large labels', () => {
    const brand = buildBrand({
      NEXT_PUBLIC_PRODUCT_NAME: 'X'.repeat(500),
      NEXT_PUBLIC_PRODUCT_MARK: 'ABCDEFGHIJK',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
    });
    expect(brand.name).toHaveLength(60);
    expect(brand.mark).toHaveLength(9);
    expect(brand.siteOrigin).toBe('http://localhost:3000');
  });
});

describe('the product name is written out in one place', () => {
  it('appears in src only in brand.ts, comments and log messages', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((entry) => {
        const path = join(dir, entry);
        return statSync(path).isDirectory() ? walk(path) : [path];
      });
    const offending: string[] = [];
    for (const path of walk('src')) {
      if (!/\.tsx?$/.test(path) || /\.test\.tsx?$/.test(path) || path.endsWith('brand.ts'))
        continue;
      readFileSync(path, 'utf8')
        .split('\n')
        .forEach((line, index) => {
          if (!/BiasLens|biaslens\.orangecat\.ch/.test(line)) return;
          const code = line.trim();
          // Comments describe the code; they are not what a reader sees.
          if (/^(\*|\/\/|\/\*)/.test(code)) return;
          // Log lines name the service for whoever reads the server's logs.
          if (/^(console\.\w+\()?'BiasLens [a-z][a-z ]*'/.test(code)) return;
          offending.push(`${path}:${index + 1}: ${code}`);
        });
    }
    expect(offending).toEqual([]);
  });
});

describe('the messages name the product only through {product}', () => {
  it('never write the name out, in any language', async () => {
    const { readFileSync } = await import('node:fs');
    const offending: string[] = [];
    for (const language of ['en', 'de', 'fr', 'ru']) {
      const walk = (tree: unknown, path: string) => {
        if (typeof tree === 'string') {
          if (/BiasLens|biaslens\.orangecat\.ch/i.test(tree)) offending.push(`${language}:${path}`);
          return;
        }
        for (const [key, value] of Object.entries(tree as Record<string, unknown>))
          walk(value, path ? `${path}.${key}` : key);
      };
      walk(JSON.parse(readFileSync(`messages/${language}.json`, 'utf8')), '');
    }
    expect(offending).toEqual([]);
  });
});
