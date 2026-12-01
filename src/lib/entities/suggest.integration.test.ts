import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { SourceResult } from '@/lib/analysis/source';
import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { namesPerson, suggestProfile, SUGGESTIONS_PER_DAY } from './suggest';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

const page = (url: string, title: string, text: string): SourceResult => ({
  ok: true,
  url,
  kind: 'html',
  title,
  text,
  truncated: false,
  metadata: null,
});
const pages: Record<string, SourceResult> = {
  'https://news.example/a': page(
    'https://news.example/a',
    'Hilfe koordiniert',
    'Die Koordinatorin Anja Kyia Dräger sagte, die Lieferung sei angekommen.',
  ),
  'https://news.example/b': page('https://news.example/b', 'Anderes', 'Ein Text über Zürich.'),
};
const read = async (url: string) =>
  pages[url] ?? ({ ok: false, url, reason: 'not found' } as SourceResult);

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

describe('naming a person', () => {
  it('needs every part of the name, in order, as whole words', () => {
    expect(namesPerson('Anja Kyia Dräger’s work', 'Anja Kyia Dräger')).toBe(true);
    expect(namesPerson('ANJA KYIA DRAEGER', 'Anja Kyia Dräger')).toBe(false);
    expect(namesPerson('Anja and Kyia Dräger', 'Anja Kyia Dräger')).toBe(false);
    expect(namesPerson('Peter Müller-Meier', 'Peter Müller')).toBe(true);
    // A single name is too little to tell who is meant.
    expect(namesPerson('Anja said', 'Anja')).toBe(false);
  });
});

describe('suggesting a profile', () => {
  it('is stored with each source as the server read it, and only if one names the person', async () => {
    const refused = await suggestProfile(
      db,
      {
        accountId: 'a1',
        name: 'Anja Kyia Dräger',
        about: 'Philologin und Übersetzerin',
        urls: ['https://news.example/b', 'https://x.com/someone', 'https://gone.example/'],
      },
      read,
    );
    expect(refused).toMatchObject({ ok: false, reason: 'no_source' });
    expect(refused.sources.map((source) => source.problem)).toEqual([
      'does_not_name',
      'social',
      'unreadable',
    ]);

    const first = await suggestProfile(
      db,
      {
        accountId: 'a1',
        name: 'Anja Kyia Dräger',
        about: 'Philologin und Übersetzerin',
        urls: ['https://news.example/a', 'https://news.example/b'],
      },
      read,
    );
    expect(first).toMatchObject({ ok: true, updated: false });
    // The same person again from the same account updates the first suggestion.
    const again = await suggestProfile(
      db,
      {
        accountId: 'a1',
        name: 'anja kyia  dräger',
        about: 'Übersetzerin',
        urls: ['https://news.example/a'],
      },
      read,
    );
    expect(again).toMatchObject({ ok: true, updated: true });
    const rows = await db.select().from(schema.profileSuggestions);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ state: 'received', about: 'Übersetzerin' });
  });

  it('stops at the daily limit per account', async () => {
    for (let n = 0; n < SUGGESTIONS_PER_DAY; n++) {
      pages[`https://news.example/p${n}`] = page(
        `https://news.example/p${n}`,
        'x',
        `Die Rednerin Person Nummer${'x'.repeat(n + 1)} sprach.`,
      );
      const result = await suggestProfile(
        db,
        {
          accountId: 'a2',
          name: `Person Nummer${'x'.repeat(n + 1)}`,
          about: 'x',
          urls: [`https://news.example/p${n}`],
        },
        read,
      );
      expect(result.ok).toBe(true);
    }
    const over = await suggestProfile(
      db,
      { accountId: 'a2', name: 'Anja Kyia Dräger', about: 'x', urls: ['https://news.example/a'] },
      read,
    );
    expect(over).toMatchObject({ ok: false, reason: 'limit' });
  });
});
