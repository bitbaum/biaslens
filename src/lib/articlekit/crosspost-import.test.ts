import { describe, expect, it } from 'vitest';

import { importHostAllowed, parseImportedCrosspost } from './crosspost-import';

describe('cross-post JSON', () => {
  it('reads bip-kit sharedArticle shape and keeps uploaded image URLs', () => {
    const parsed = parseImportedCrosspost({
      article: {
        title: 'Why the river rose',
        excerpt: 'A fixture.',
        body: 'The street stayed wet.\n\n![Gauge](https://orangecat.ch/uploads/gauge.png)',
        canonical: 'https://orangecat.ch/blog/why-the-river-rose',
        author: 'Cato',
      },
    });
    expect(parsed).toMatchObject({
      title: 'Why the river rose',
      canonical: 'https://orangecat.ch/blog/why-the-river-rose',
    });
    expect(parsed?.body).toContain('https://orangecat.ch/uploads/gauge.png');
  });

  it('allows only https fleet hosts', () => {
    expect(importHostAllowed('https://orangecat.ch/api/articles/x')).toBeTruthy();
    expect(importHostAllowed('https://biaslens.orangecat.ch/api/writing/abc')).toBeTruthy();
    expect(importHostAllowed('http://orangecat.ch/x')).toBeNull();
    expect(importHostAllowed('https://evil.example/x')).toBeNull();
  });
});
