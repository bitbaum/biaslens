import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { user as users } from '@bitbaum/accountkit/auth/schema';
import {
  FIXTURE_ARTICLE_A,
  FIXTURE_ARTICLE_B,
  FIXTURE_UNPUBLISHED,
} from '@/lib/articlekit/fixture';
import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { importArticleSource, writtenArticleSource } from './import-source';
import { getWrittenArticle, listPublishedSeriesArticles } from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
  await db
    .insert(users)
    .values([{ id: 'anna', name: 'Anna', email: 'anna@example.org', emailVerified: true }]);
}, 30_000);
afterAll(() => pg.close());

describe('importing a shared source file', () => {
  it('stores series, canonical URL and cross-post from fixture markdown', async () => {
    const first = await importArticleSource(db, 'anna', FIXTURE_ARTICLE_A);
    const second = await importArticleSource(db, 'anna', FIXTURE_ARTICLE_B);
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    const article = await getWrittenArticle(db, first.id);
    expect(article).toMatchObject({
      title: 'Why the river rose',
      seriesSlug: 'river-notes',
      seriesOrder: 1,
      canonicalUrl: 'https://orangecat.ch/blog/why-the-river-rose',
      status: 'published',
    });
    expect(article?.crosspost?.[0]?.site).toBe('orangecat');
    expect(article?.body).toContain('```deep Under the hood');
    const listed = await listPublishedSeriesArticles(db);
    expect(listed.map((row) => row.seriesOrder)).toEqual([1, 2]);
    const source = writtenArticleSource(article!);
    expect(source).toContain('canonical_url: "https://orangecat.ch/blog/why-the-river-rose"');
    expect(source).toContain('series: River notes');
  });

  it('keeps an unpublished fixture as a draft', async () => {
    const result = await importArticleSource(db, 'anna', FIXTURE_UNPUBLISHED);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.published).toBe(false);
    expect(await getWrittenArticle(db, result.id)).toBeNull();
    expect((await getWrittenArticle(db, result.id, 'anna'))?.status).toBe('draft');
  });
});
