import { readFileSync } from 'node:fs';

import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { proxy } from './proxy';

const at = (path: string) => proxy(new NextRequest(new URL(path, 'https://site.test')));

describe('the proxy', () => {
  it('sends /de and /de/about through the language route with an absolute address', () => {
    // A relative Location made Next answer 500 ("Invalid URL") on /de in production.
    expect(at('/de').headers.get('location')).toBe('https://site.test/api/locale?to=de&next=%2F');
    expect(at('/fr/about').headers.get('location')).toBe(
      'https://site.test/api/locale?to=fr&next=%2Fabout',
    );
    expect(at('/ru/about').headers.get('location')).toBe(
      'https://site.test/api/locale?to=ru&next=%2Fabout',
    );
  });

  it('opens an article link put after the address in /analyze', () => {
    expect(at('/https://example.ch/a').headers.get('location')).toBe(
      'https://site.test/analyze?u=https%3A%2F%2Fexample.ch%2Fa',
    );
  });

  it('leaves every other page alone', () => {
    expect(at('/about').headers.get('location')).toBeNull();
  });
});

describe('the language row', () => {
  it('is plain links: a prefetched next/link would run /api/locale and switch the language unasked', () => {
    const source = readFileSync(
      new URL('./app/_components/SiteLanguages.tsx', import.meta.url),
      'utf8',
    );
    expect(source).not.toMatch(/from 'next\/link'/);
    expect(source).not.toMatch(/Link=/);
  });
});
