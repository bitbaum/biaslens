import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { SourceResult } from '@/lib/analysis/source';
import { removeAccountData } from '@/lib/accounts/delete';
import { isVerifiedOwner, verifiedClaim } from '@/lib/claims/store';
import { setApproval, setAutoPublish } from '@/lib/claims/voice';
import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import { rewriteLabel } from '@/lib/rewrite/run';
import * as schema from '@/lib/db/schema';
import { setFollow } from '@/lib/follows/store';

import { aliasOf, createSelfProfile, mergeProfile, newLocalId, startReaderProfile } from './own';
import {
  argumentOf,
  ensureProfile,
  getProfile,
  getSimulation,
  linkProfile,
  listProfiles,
  LOCAL_ID,
  PROFILE_ID,
  profileMaterial,
} from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

const page = (url: string, text: string): SourceResult => ({
  ok: true,
  url,
  kind: 'html',
  title: 'Seite',
  text,
  truncated: false,
  metadata: null,
});
const read = async (url: string): Promise<SourceResult> =>
  url.includes('names')
    ? page(url, 'Die Koordinatorin Anja Kyia Dräger sagte, die Lieferung sei angekommen.')
    : page(url, 'Ein Text über Zürich.');

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

describe('local ids', () => {
  it('never look like a Wikidata item or lexeme', () => {
    for (let n = 0; n < 50; n++) {
      const id = newLocalId();
      expect(id).toMatch(LOCAL_ID);
      expect(id).toMatch(PROFILE_ID);
      expect(id).not.toMatch(/^[QL]\d+$/);
    }
    expect(PROFILE_ID.test('L123')).toBe(false);
  });
});

describe('your own profile', () => {
  it('is held by the account at once, one per account', async () => {
    const made = await createSelfProfile(db, {
      accountId: 'me',
      name: '  Anja   Beispiel ',
      about: 'Übersetzerin in Bern',
      links: ['https://anja.example/', 'not a link'],
    });
    expect(made.existed).toBe(false);
    const profile = await getProfile(db, made.qid);
    expect(profile).toMatchObject({
      label: 'Anja Beispiel',
      origin: 'self',
      createdBy: 'me',
      sources: [{ url: 'https://anja.example/', title: null }],
    });
    expect(await verifiedClaim(db, made.qid)).toMatchObject({ method: 'account', address: null });
    expect(await isVerifiedOwner(db, made.qid, 'me')).toBe(true);
    expect(await isVerifiedOwner(db, made.qid, 'someone')).toBe(false);
    const again = await createSelfProfile(db, {
      accountId: 'me',
      name: 'Other',
      about: '',
      links: [],
    });
    expect(again).toEqual({ qid: made.qid, existed: true });
  });
});

describe('a person not yet here', () => {
  it('is started only from links that name them, and only once', async () => {
    const refused = await startReaderProfile(
      db,
      {
        accountId: 'r',
        name: 'Anja Kyia Dräger',
        about: 'Übersetzerin',
        urls: ['https://x.example/other'],
      },
      read,
    );
    expect(refused).toMatchObject({ ok: false, reason: 'no_source' });
    const started = await startReaderProfile(
      db,
      {
        accountId: 'r',
        name: 'Anja Kyia Dräger',
        about: 'Übersetzerin und Gewerkschafterin',
        urls: ['https://news.example/names', 'https://x.example/other'],
      },
      read,
    );
    if (!started.ok) throw new Error(started.reason);
    const profile = await getProfile(db, started.qid);
    expect(profile?.origin).toBe('reader');
    // Only the link that names her is kept.
    expect(profile?.sources.map((source) => source.url)).toEqual(['https://news.example/names']);
    expect(await verifiedClaim(db, started.qid)).toBeNull();
    const second = await startReaderProfile(
      db,
      {
        accountId: 'other',
        name: 'anja kyia dräger',
        about: 'Übersetzerin',
        urls: ['https://news.example/names'],
      },
      read,
    );
    expect(second).toMatchObject({ ok: true, qid: started.qid, existed: true });
    expect((await listProfiles(db)).some((item) => item.qid === started.qid)).toBe(true);
  });
});

describe('a local profile that finds its Wikidata item', () => {
  it('becomes that item’s profile, with its holder, follows and an alias', async () => {
    const made = await createSelfProfile(db, {
      accountId: 'm1',
      name: 'Erika Merge',
      about: '',
      links: [],
    });
    await setFollow(db, { accountId: 'fan', qid: made.qid, follow: true });
    await mergeProfile(db, made.qid, 'Q4242');
    expect(await getProfile(db, made.qid)).toBeNull();
    expect((await getProfile(db, 'Q4242'))?.origin).toBe('wikidata');
    expect(await isVerifiedOwner(db, 'Q4242', 'm1')).toBe(true);
    const [follow] = await db
      .select()
      .from(schema.follows)
      .where(eq(schema.follows.accountId, 'fan'));
    expect(follow?.target).toBe('Q4242');
    expect(await aliasOf(db, made.qid)).toBe('Q4242');
  });

  it('moves into an item that already has a profile, whose holder stays', async () => {
    await ensureProfile(db, {
      qid: 'Q5151',
      kind: 'person',
      label: 'Held Person',
      description: null,
    });
    await db.insert(schema.profileClaims).values({
      id: 'claim-q5151',
      qid: 'Q5151',
      accountId: 'holder',
      state: 'verified',
      method: 'website',
      address: 'https://held.example/',
      code: 'x',
      verifiedAt: new Date(),
    });
    const made = await createSelfProfile(db, {
      accountId: 'm2',
      name: 'Held Person',
      about: '',
      links: [],
    });
    await mergeProfile(db, made.qid, 'Q5151');
    expect(await isVerifiedOwner(db, 'Q5151', 'holder')).toBe(true);
    expect(await getProfile(db, made.qid)).toBeNull();
    expect(await aliasOf(db, made.qid)).toBe('Q5151');
  });
});

describe('deleting the account', () => {
  it('deletes its own profile, and leaves a profile it started for someone else', async () => {
    const own = await createSelfProfile(db, {
      accountId: 'leaver',
      name: 'Leaving Person',
      about: '',
      links: [],
    });
    const started = await startReaderProfile(
      db,
      {
        accountId: 'leaver',
        name: 'Anja Kyia Dräger Zwei',
        about: 'Übersetzerin',
        urls: ['https://news.example/names-2'],
      },
      async (url) => page(url, 'Anja Kyia Dräger Zwei sprach.'),
    );
    if (!started.ok) throw new Error(started.reason);
    const removed = await removeAccountData(db, 'leaver');
    expect(removed.ownProfile).toBe(1);
    expect(await getProfile(db, own.qid)).toBeNull();
    expect((await getProfile(db, started.qid))?.createdBy).toBeNull();
  });
});

describe('the AI voice of an own profile', () => {
  it('stays a draft only its holder sees until approved, and publishes freely when they say so', async () => {
    const made = await createSelfProfile(db, {
      accountId: 'voice',
      name: 'Vera Stimme',
      about: '',
      links: [],
    });
    const reading = await analyzeArticle(
      { mode: 'text', url: null, text: FIXTURE_ARTICLE, outputLanguage: 'de' },
      {
        readSource: async () => ({ ok: false, url: '', reason: '' }),
        complete: async (_m, pass) => ({
          text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
          modelId: null,
        }),
      },
    );
    const reportId = await saveReport(db, reading);
    const voice = { kind: 'person' as const, name: 'Vera Stimme', qid: made.qid };
    const write = async (held: boolean) => {
      const id = await saveRewrite(
        db,
        { reportId, form: 'response', voice, length: 'full', held, authorId: 'voice' },
        {
          title: 'Meine Antwort',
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
      await linkProfile(db, { qid: made.qid, relation: 'simulated', reportId, rewriteId: id });
      return id;
    };
    const draft = await write(true);
    const listed = async () =>
      (await profileMaterial(db, made.qid)).simulations.map((s) => s.rewriteId);
    expect(await listed()).toEqual([]);
    expect(await argumentOf(db, draft)).toBeNull();
    expect((await getSimulation(db, made.qid, draft))?.held).toBe(true);

    await setApproval(db, { accountId: 'voice', rewriteId: draft, approved: true });
    expect(await listed()).toEqual([draft]);
    // Taking the approval back hides it again, unless the holder lets it publish freely.
    await setApproval(db, { accountId: 'voice', rewriteId: draft, approved: false });
    expect(await listed()).toEqual([]);
    await setAutoPublish(db, { accountId: 'voice', qid: made.qid, on: true });
    expect((await getProfile(db, made.qid))?.autoPublish).toBe(true);
    await setApproval(db, { accountId: 'voice', rewriteId: draft, approved: false });
    expect(await listed()).toEqual([draft]);
    // Nobody else may switch it.
    await expect(
      setAutoPublish(db, { accountId: 'stranger', qid: made.qid, on: false }),
    ).rejects.toThrow();
  });
});
