import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import * as schema from '@/lib/db/schema';
import { ensureProfile, linkProfile } from '@/lib/entities/store';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import { rewriteLabel } from '@/lib/rewrite/run';

import {
  feedFor,
  followedProfiles,
  isFollowing,
  readerInterests,
  setFollow,
  setReaderInterests,
} from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

async function reading(text = FIXTURE_ARTICLE) {
  const result = await analyzeArticle(
    { mode: 'text', url: null, text, outputLanguage: 'de' },
    {
      readSource: async () => ({ ok: false, url: '', reason: '' }),
      complete: async (_m, pass) => ({
        text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
        modelId: null,
      }),
    },
  );
  return saveReport(db, result);
}

async function simulation(reportId: string, qid: string, name: string) {
  const voice = { kind: 'person' as const, name, qid };
  const id = await saveRewrite(
    db,
    { reportId, form: 'response', voice, length: 'full' },
    {
      title: `Antwort von ${name}`,
      text: 'Ein Absatz.',
      label: rewriteLabel(voice, 'de'),
      simulated: true,
      factDiff: null,
      evidence: null,
      voiceNotes: null,
      modelId: null,
      promptVersion: 'rewrite@test',
    },
  );
  await linkProfile(db, { qid, relation: 'simulated', reportId, rewriteId: id });
  return id;
}

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
  for (const [qid, label] of [
    ['Q1', 'Alex Karp'],
    ['Q2', 'Peter Thiel'],
  ])
    await ensureProfile(db, { qid, kind: 'person', label, description: null });
}, 30_000);
afterAll(() => pg.close());

describe('following a profile', () => {
  it('is per account, idempotent, and only for a profile that exists', async () => {
    expect(await setFollow(db, { accountId: 'a', qid: 'Q999', follow: true })).toEqual({
      ok: false,
      reason: 'no_profile',
    });
    expect(await setFollow(db, { accountId: 'a', qid: 'Q1', follow: true })).toEqual({
      ok: true,
      following: true,
    });
    await setFollow(db, { accountId: 'a', qid: 'Q1', follow: true });
    expect((await followedProfiles(db, 'a')).map((p) => p.label)).toEqual(['Alex Karp']);
    expect(await isFollowing(db, 'b', 'Q1')).toBe(false);
    await setFollow(db, { accountId: 'a', qid: 'Q1', follow: false });
    expect(await isFollowing(db, 'a', 'Q1')).toBe(false);
    // Stopping what was never followed is fine.
    expect((await setFollow(db, { accountId: 'a', qid: 'Q2', follow: false })).ok).toBe(true);
  });

  it('brings what is public about followed profiles to the desk, newest first', async () => {
    await setFollow(db, { accountId: 'reader', qid: 'Q1', follow: true });
    const listed = await reading();
    // A reading from a link is public (the fixture is pasted text, which is unlisted).
    await db
      .update(schema.savedReports)
      .set({ visibility: 'public' })
      .where(eq(schema.savedReports.id, listed));
    await linkProfile(db, { qid: 'Q1', relation: 'author', reportId: listed });
    const sim = await simulation(listed, 'Q1', 'Alex Karp');
    // Not followed: never in the feed.
    await simulation(listed, 'Q2', 'Peter Thiel');
    // Withdrawn: left out.
    const gone = await simulation(listed, 'Q1', 'Alex Karp');
    await db
      .update(schema.rewrites)
      .set({ withdrawnAt: new Date() })
      .where(eq(schema.rewrites.id, gone));
    // A reading of a pasted text is unlisted: left out.
    const pasted = await reading(FIXTURE_ARTICLE + ' Ein Nachsatz für einen anderen Text.');
    await db
      .update(schema.savedReports)
      .set({ visibility: 'unlisted' })
      .where(eq(schema.savedReports.id, pasted));
    await linkProfile(db, { qid: 'Q1', relation: 'author', reportId: pasted });

    const feed = await feedFor(db, 'reader');
    expect(feed.map((item) => [item.kind, item.rewriteId ?? item.reportId])).toEqual([
      ['simulation', sim],
      ['reading', listed],
    ]);
    // Sixty days on, nothing is new.
    expect(await feedFor(db, 'reader', { now: new Date(Date.now() + 61 * 86_400_000) })).toEqual(
      [],
    );
    expect(await feedFor(db, 'nobody')).toEqual([]);
  });

  it('stores reader interests independently of followed profiles', async () => {
    await setFollow(db, { accountId: 'reader2', qid: 'Q1', follow: true });
    const saved = await setReaderInterests(db, 'reader2', {
      places: ['ch', 'ru', 'BAD PLACE!'],
      topics: ['  AI   regulation ', 'a', 'AI regulation', 'Энергетика'],
      languages: ['ru', 'de-CH'],
      feedUrls: ['https://meduza.io/rss/all'],
      lens: 'neutral',
    });
    expect(saved).toEqual({
      ok: true,
      interests: {
        places: ['CH', 'RU'],
        topics: ['AI regulation', 'Энергетика'],
        languages: ['de-CH', 'ru'],
        feedUrls: ['https://meduza.io/rss/all'],
        lens: 'neutral',
      },
    });
    expect((await followedProfiles(db, 'reader2')).map((p) => p.qid)).toEqual(['Q1']);
    expect(await setReaderInterests(db, 'reader2', { feedUrls: ['javascript:alert(1)'] })).toEqual({
      ok: false,
      reason: 'invalid',
    });

    const updated = await setReaderInterests(db, 'reader2', { lens: null, topics: ['Trade'] });
    expect(updated).toEqual({
      ok: true,
      interests: {
        places: ['CH', 'RU'],
        topics: ['Trade'],
        languages: ['de-CH', 'ru'],
        feedUrls: ['https://meduza.io/rss/all'],
        lens: null,
      },
    });
    expect(await readerInterests(db, 'reader2')).toEqual(updated.ok ? updated.interests : null);
  });
});
