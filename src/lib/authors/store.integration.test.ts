/** Author profiles against a real (in-memory) Postgres. Fictional accounts throughout. */
import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { user as users } from '@bitbaum/accountkit/auth/schema';
import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';
import { createWrittenArticle } from '@/lib/writing/store';

import type { AuthorProfileInput } from './profile';
import {
  authorRecord,
  bylinesFor,
  getAuthorByAccount,
  getAuthorByHandle,
  leadImage,
  listAuthorArticles,
  saveAuthorProfile,
} from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
  await db.insert(users).values([
    { id: 'lena', name: 'Lena Muster', email: 'lena@example.org', emailVerified: true },
    { id: 'tom', name: 'Tom Beispiel', email: 'tom@example.org', emailVerified: true },
  ]);
}, 30_000);
afterAll(() => pg.close());

const profile = (over: Partial<AuthorProfileInput> = {}): AuthorProfileInput => ({
  handle: 'lena',
  displayName: 'Lena M.',
  bio: 'Notes from my street.',
  portrait: null,
  links: [],
  ...over,
});

const piece = (title: string, status: 'published' | 'draft', body = 'The river rose.') => ({
  title,
  body,
  status,
  respondToId: null,
  sourceUrl: null,
  sourceTitle: null,
});

describe('a profile', () => {
  it('is made once per account and changed in place', async () => {
    const made = await saveAuthorProfile(db, 'lena', profile());
    expect(made).toMatchObject({ ok: true, profile: { handle: 'lena', displayName: 'Lena M.' } });
    const changed = await saveAuthorProfile(db, 'lena', profile({ bio: 'A new line.' }));
    expect(changed.ok && changed.profile.bio).toBe('A new line.');
    expect(await db.select().from(schema.authorProfiles)).toHaveLength(1);
    expect(await getAuthorByHandle(db, '@LENA')).toMatchObject({ accountId: 'lena' });
    expect(await getAuthorByAccount(db, 'tom')).toBeNull();
  });

  it('keeps its handle: another account cannot take it, in any case', async () => {
    expect(await saveAuthorProfile(db, 'tom', profile({ handle: 'Lena' }))).toEqual({
      ok: false,
      reason: 'taken',
    });
    expect(await saveAuthorProfile(db, 'tom', profile({ handle: 'tom-b' }))).toMatchObject({
      ok: true,
    });
  });

  it('frees a handle its writer gave up', async () => {
    await saveAuthorProfile(db, 'lena', profile({ handle: 'lena-m' }));
    expect(await getAuthorByHandle(db, 'lena')).toBeNull();
    expect(await saveAuthorProfile(db, 'tom', profile({ handle: 'lena' }))).toMatchObject({
      ok: true,
    });
    // Back as they were, for the tests below.
    await saveAuthorProfile(db, 'tom', profile({ handle: 'tom-b', displayName: 'Tom B.' }));
    await saveAuthorProfile(db, 'lena', profile());
  });
});

describe('the pieces on a profile', () => {
  it('are the author’s published ones only, newest first, with reading time and lead image', async () => {
    const first = await createWrittenArticle(db, 'lena', piece('First', 'published'));
    await new Promise((resolve) => setTimeout(resolve, 5));
    const second = await createWrittenArticle(
      db,
      'lena',
      piece('Second', 'published', '![The flooded square](/media/uploads/a1.webp)\n\nWater.'),
    );
    await createWrittenArticle(db, 'lena', piece('A draft', 'draft'));
    await createWrittenArticle(db, 'tom', piece('Someone else’s', 'published'));

    const listed = await listAuthorArticles(db, 'lena');
    expect(listed.map((a) => a.id)).toEqual([second.id, first.id]);
    expect(listed[0]).toMatchObject({
      title: 'Second',
      readingMinutes: 1,
      image: { url: '/media/uploads/a1.webp', alt: 'The flooded square' },
    });
    expect(listed[1].image).toBeNull();

    const record = await authorRecord(db, 'lena');
    expect(record.pieces).toBe(2);
    expect(record.since?.getTime()).toBe(listed[1].publishedAt.getTime());
    expect(await authorRecord(db, 'nobody')).toEqual({ pieces: 0, since: null });
  });

  it('take a lead image only from the site or https', () => {
    expect(leadImage('![x](javascript:alert(1))')).toBeNull();
    expect(leadImage('Text ![A](https://example.org/a.jpg) more')).toEqual({
      url: 'https://example.org/a.jpg',
      alt: 'A',
    });
  });
});

describe('bylines', () => {
  it('know the profile of each account that has one', async () => {
    const map = await bylinesFor(db, ['lena', 'tom', 'nobody', 'lena']);
    expect(Object.fromEntries(map)).toEqual({
      lena: { handle: 'lena', displayName: 'Lena M.' },
      tom: { handle: 'tom-b', displayName: 'Tom B.' },
    });
    expect((await bylinesFor(db, [])).size).toBe(0);
  });
});
