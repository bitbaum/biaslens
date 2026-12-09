import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/config/brand', () => ({
  BRAND: { siteOrigin: 'https://biaslens.orangecat.ch' },
}));

import robots from './robots';

describe('robots()', () => {
  it('keeps search engines out of private/generated routes while allowing Twitterbot share cards', () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];

    const wildcard = rules.find((r) => r.userAgent === '*');
    expect(wildcard?.disallow).toEqual(
      expect.arrayContaining(['/api/', '/r/', '/a/', '/who/', '/desk', '/settings', '/account']),
    );

    const twitter = rules.find((r) => r.userAgent === 'Twitterbot');
    expect(twitter?.allow).toEqual(expect.arrayContaining(['/', '/r/', '/a/', '/who/']));
    expect(twitter?.disallow).toEqual(
      expect.arrayContaining(['/api/', '/desk', '/settings', '/account']),
    );
  });
});
