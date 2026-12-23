import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import { saveAuthorProfile } from '@/lib/authors/store';
import { startClaim, verifyClaim } from '@/lib/claims/store';
import { publishOwnAnswer, recordPosition, setApproval } from '@/lib/claims/voice';
import * as schema from '@/lib/db/schema';
import { ensureProfile, linkProfile } from '@/lib/entities/store';
import { enqueueJob } from '@/lib/jobs/store';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import { rewriteLabel, type RewriteResult } from '@/lib/rewrite/run';
import { addComment } from '@/lib/writing/comments';
import { createWrittenArticle } from '@/lib/writing/store';

import { removeAccountData } from './delete';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;
const voice = { kind: 'person' as const, name: 'Erika Beispiel', qid: 'Q100' };
const written = (simulated: boolean): RewriteResult => ({
  title: 'Eine Antwort',
  text: 'Erster Absatz.\n\nZweiter Absatz.',
  label: rewriteLabel(voice, 'de'),
  simulated,
  factDiff: null,
  evidence: null,
  voiceNotes: null,
  modelId: null,
  promptVersion: 'rewrite@test',
});
const article = (title: string) => ({
  title,
  body: 'Ein Absatz, lang genug für einen Artikel.',
  status: 'published' as const,
  respondToId: null,
  sourceUrl: null,
  sourceTitle: null,
});

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

describe('deleting an account', () => {
  it('removes what the account wrote and held, and leaves everyone else’s', async () => {
    const result = await analyzeArticle(
      { mode: 'text', url: null, text: FIXTURE_ARTICLE, outputLanguage: 'de' },
      {
        readSource: async () => ({ ok: false, url: '', reason: '' }),
        complete: async (_m, pass) => ({
          text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
          modelId: null,
        }),
      },
    );
    const reportId = await saveReport(db, result);
    await ensureProfile(db, {
      qid: 'Q100',
      kind: 'person',
      label: 'Erika Beispiel',
      description: null,
    });
    const claim = await startClaim(db, {
      qid: 'Q100',
      accountId: 'erika',
      address: { method: 'website', address: 'https://erika.example/', source: 'x' },
    });
    await verifyClaim(db, claim.id, 'https://erika.example/');

    // Someone else's simulation of Erika, approved by her.
    const other = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full', authorId: 'reader' },
      written(true),
    );
    await linkProfile(db, { qid: 'Q100', relation: 'simulated', reportId, rewriteId: other });
    await setApproval(db, { accountId: 'erika', rewriteId: other, approved: true });
    // A simulation Erika asked for, a text she brought, and her own answer.
    const asked = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full', authorId: 'erika' },
      written(true),
    );
    const brought = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full', authorId: 'erika' },
      written(false),
    );
    const own = await publishOwnAnswer(db, {
      accountId: 'erika',
      qid: 'Q100',
      name: 'Erika Beispiel',
      reportId,
      title: 'Meine Antwort',
      text: 'Das ist meine eigene Antwort auf diesen Artikel, in meinen Worten.',
    });
    await recordPosition(db, {
      qid: 'Q100',
      accountId: 'erika',
      text: 'Ich bin dafür.',
      passage: null,
      rewriteId: null,
    });
    await recordPosition(db, {
      qid: 'Q100',
      accountId: 'reader',
      text: 'Sie ist dagegen.',
      passage: null,
      rewriteId: null,
    });
    const hers = await createWrittenArticle(db, 'erika', article('Ihr Artikel'));
    const theirs = await createWrittenArticle(db, 'reader', article('Sein Artikel'));
    await addComment(db, hers.id, 'reader', 'Ein Kommentar unter ihrem Artikel.');
    await addComment(db, theirs.id, 'erika', 'Ihr Kommentar.');
    await addComment(db, theirs.id, 'reader', 'Ein eigener Kommentar.');
    await enqueueJob(db, { kind: 'rewrite', requester: 'account:erika', input: {} });
    await enqueueJob(db, { kind: 'rewrite', requester: 'account:reader', input: {} });
    await saveAuthorProfile(db, 'erika', {
      handle: 'erika-b',
      displayName: 'Erika B.',
      bio: '',
      portrait: null,
      links: [],
    });

    const removed = await removeAccountData(db, 'erika');
    expect(removed).toMatchObject({
      articles: 1,
      comments: 1,
      claims: 1,
      positions: 1,
      ownTexts: 2,
      simulationsUnsigned: 1,
      jobs: 1,
      suggestions: 0,
      follows: 0,
      ownProfile: 0,
      authorProfile: 1,
    });
    expect(await db.select().from(schema.authorProfiles)).toHaveLength(0);

    const rewrites = await db.select().from(schema.rewrites);
    const ids = rewrites.map((row) => row.id);
    expect(ids).not.toContain(own);
    expect(ids).not.toContain(brought);
    expect(rewrites.find((row) => row.id === asked)?.authorId).toBeNull();
    const approved = rewrites.find((row) => row.id === other)!;
    expect(approved).toMatchObject({ approvedAt: null, claimId: null, authorId: 'reader' });
    expect(approved.label).not.toContain('Erika Beispiel am');

    expect(await db.select().from(schema.profileClaims)).toHaveLength(0);
    expect((await db.select().from(schema.positions)).map((row) => row.authorId)).toEqual([
      'reader',
    ]);
    expect((await db.select().from(schema.writtenArticles)).map((row) => row.id)).toEqual([
      theirs.id,
    ]);
    expect((await db.select().from(schema.comments)).map((row) => row.authorId)).toEqual([
      'reader',
    ]);
    expect(
      await db.select().from(schema.jobs).where(eq(schema.jobs.requester, 'account:erika')),
    ).toHaveLength(0);
    expect(await db.select().from(schema.jobs)).toHaveLength(1);

    // A second run finds nothing left.
    expect(Object.values(await removeAccountData(db, 'erika')).every((n) => n === 0)).toBe(true);
  });
});
