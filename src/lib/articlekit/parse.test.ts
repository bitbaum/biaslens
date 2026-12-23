import { describe, expect, it } from 'vitest';

import { FIXTURE_ARTICLE_A, FIXTURE_ARTICLE_B, FIXTURE_UNPUBLISHED } from './fixture';
import { parseArticleBody } from './folds';
import {
  crosspostedOnOrangeCat,
  orangeCatUrl,
  parseArticleSource,
  serializeArticleSource,
} from './parse';

describe('parseArticleSource', () => {
  it('reads the shared frontmatter, hood folds, images and charts from a fixture file', () => {
    const parsed = parseArticleSource(FIXTURE_ARTICLE_A);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.article.frontmatter).toMatchObject({
      title: 'Why the river rose',
      date: '2026-03-01',
      series: 'river-notes',
      seriesTitle: 'River notes',
      seriesOrder: 1,
      canonicalUrl: 'https://orangecat.ch/blog/why-the-river-rose',
      published: true,
    });
    expect(crosspostedOnOrangeCat(parsed.article.frontmatter)).toBe(true);
    expect(orangeCatUrl(parsed.article.frontmatter)).toBe(
      'https://orangecat.ch/blog/why-the-river-rose',
    );
    expect(parsed.article.body).toContain('```deep Under the hood');
    expect(parsed.article.body).toContain('```chart');
    expect(parsed.article.body).toContain('![A wet street]');
  });

  it('treats topic as series and a crosspost URL as OrangeCat', () => {
    const parsed = parseArticleSource(`---
title: Topic alias
topic: River Notes
crosspost: [https://orangecat.ch/blog/topic-alias]
---

Body.
`);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.article.frontmatter.series).toBe('river-notes');
    expect(orangeCatUrl(parsed.article.frontmatter)).toBe('https://orangecat.ch/blog/topic-alias');
  });

  it('refuses a file without a title or a body, and a bad canonical URL', () => {
    expect(parseArticleSource('Just a body.').ok).toBe(false);
    expect(
      parseArticleSource(`---
title: Named
canonical_url: javascript:alert(1)
---

Body.
`).ok,
    ).toBe(false);
  });

  it('keeps an unpublished fixture unpublished', () => {
    const parsed = parseArticleSource(FIXTURE_UNPUBLISHED);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.article.frontmatter.published).toBe(false);
  });

  it('round-trips a fixture through serialize', () => {
    const parsed = parseArticleSource(FIXTURE_ARTICLE_B);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const again = parseArticleSource(serializeArticleSource(parsed.article));
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.article.frontmatter.seriesOrder).toBe(2);
    expect(again.article.body).toContain('```hood Under the hood');
  });
});

describe('hood folds', () => {
  it('lifts deep and hood fences into their own segments, with the inner markdown parsed', () => {
    const a = parseArticleSource(FIXTURE_ARTICLE_A);
    const b = parseArticleSource(FIXTURE_ARTICLE_B);
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;
    const deep = parseArticleBody(a.article.body, { charts: 'lenient' });
    expect(deep.some((segment) => segment.kind === 'hood')).toBe(true);
    const fold = deep.find((segment) => segment.kind === 'hood');
    expect(fold?.kind === 'hood' && fold.title).toBe('Under the hood: how the gauge is read');
    expect(fold?.kind === 'hood' && fold.blocks.some((block) => block.type === 'p')).toBe(true);
    const hood = parseArticleBody(b.article.body, { charts: 'lenient' });
    expect(hood.find((segment) => segment.kind === 'hood')).toMatchObject({
      kind: 'hood',
      title: 'Under the hood: the shovel rota',
    });
  });
});
