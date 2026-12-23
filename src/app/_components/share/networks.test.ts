import { describe, expect, it } from 'vitest';

import { NETWORKS, QUICK_NETWORKS } from './networks';

describe('share networks', () => {
  it('puts WhatsApp, Telegram and X one tap away', () => {
    expect(QUICK_NETWORKS.map((network) => network.name)).toEqual(['WhatsApp', 'Telegram', 'X']);
  });

  it('builds https share links that carry the page URL', () => {
    const url = 'https://biaslens.example/r/abc12345';
    const text = `A finding ${url}`;
    for (const network of QUICK_NETWORKS) {
      const href = network.href(text, url, 'Title');
      expect(href.startsWith('https://')).toBe(true);
      expect(decodeURIComponent(href)).toContain(url);
    }
    expect(NETWORKS.length).toBeGreaterThan(QUICK_NETWORKS.length);
  });
});
