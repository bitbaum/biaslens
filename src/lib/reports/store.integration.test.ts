import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import * as schema from '@/lib/db/schema';
import { enqueueJob, finishJob, getJob, scrubReadings } from '@/lib/jobs/store';

import {
  createReply,
  deleteReport,
  findCachedReport,
  getReply,
  getReport,
  madeReport,
  newPublicId,
  saveReport,
  type Db,
} from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  // The committed migrations, in order: the schema production actually runs.
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

let modelCalls = 0;
const deps = () => ({
  readSource: async () => ({ ok: false as const, url: '', reason: 'unused' }),
  complete: async (_messages: unknown, pass: 'reading' | 'assessment') => {
    modelCalls++;
    return {
      text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
      modelId: 'mock',
    };
  },
  cache: {
    find: async (key: Parameters<typeof findCachedReport>[1]) => {
      const saved = await findCachedReport(db, key);
      return saved && { id: saved.id, result: saved.result };
    },
    save: (result: Parameters<typeof saveReport>[1]) => saveReport(db, result),
  },
});
const input = {
  mode: 'text' as const,
  url: null,
  text: FIXTURE_ARTICLE,
  outputLanguage: 'de' as const,
};

describe('saved reports', () => {
  it('saves a report without the article text and serves the same text from the cache', async () => {
    const first = await analyzeArticle(input, deps());
    expect(first.saved).toMatchObject({ cached: false });
    const callsAfterFirst = modelCalls;

    const second = await analyzeArticle(input, deps());
    expect(modelCalls).toBe(callsAfterFirst);
    expect(second.saved).toEqual({ id: first.saved!.id, cached: true });
    expect(second.sourceText).toBe(first.sourceText);

    const stored = await getReport(db, first.saved!.id);
    expect(stored?.result.sourceText).toBeNull();
    expect(JSON.stringify(stored?.result)).not.toContain(
      'Kritiker aus der Verwaltung sprechen von einer gefährlichen Entwicklung, wollen',
    );
    expect(stored?.result.report.detections).toHaveLength(3);
  });

  it('serves a reading stored with "unknown" bylines without it, on every path that loads one', async () => {
    const made = await analyzeArticle({ ...input, outputLanguage: 'fr' }, deps());
    const id = made.saved!.id;
    // As older readings were stored: the model's placeholder, in any case.
    await pg.query(
      `update "SavedReport" set "result" = jsonb_set("result", '{report,byline}', $1::jsonb) where "id" = $2`,
      [
        JSON.stringify({
          authors: ['Unknown'],
          publication: ' UNKNOWN ',
          date: 'unknown',
          source: 'model',
        }),
        id,
      ],
    );
    const byline = (await getReport(db, id))?.result.report.byline;
    expect(byline).toMatchObject({ authors: [], publication: null, date: null });
    const reply = await createReply(db, {
      reportId: id,
      parentReplyId: null,
      occasion: 'x',
      length: 'short',
      blocks: ['a'],
      senderName: null,
      note: null,
    });
    expect((await getReply(db, reply))?.report.result.report.byline.authors).toEqual([]);
    const cached = await findCachedReport(db, {
      textSha256: made.origin.textSha256,
      promptVersion: made.run.promptVersion,
      language: 'fr',
    });
    expect(cached?.result.report.byline.publication).toBeNull();
  });

  it('keeps languages apart and refuses malformed ids', async () => {
    const english = await analyzeArticle({ ...input, outputLanguage: 'en' }, deps());
    const german = await analyzeArticle(input, deps());
    expect(english.saved!.id).not.toBe(german.saved!.id);
    expect(await getReport(db, "x'; drop table")).toBeNull();
    expect(await getReport(db, newPublicId())).toBeNull();
  });

  it('creates a reply and reads it back with its report', async () => {
    const result = await analyzeArticle(input, deps());
    const id = await createReply(db, {
      reportId: result.saved!.id,
      parentReplyId: null,
      occasion: 'friend',
      length: 'line',
      blocks: ['findings', 'voices'],
      senderName: 'Anna',
      note: 'Schau dir die Zahlen an.',
    });
    const loaded = await getReply(db, id);
    expect(loaded?.reply).toMatchObject({ blocks: ['findings', 'voices'], senderName: 'Anna' });
    expect(loaded?.report.id).toBe(result.saved!.id);
  });
});

describe('deleting a reading', () => {
  let text = 0;
  /** A new reading, and a way to record a done analyze job that led to it. */
  const reading = async () => {
    const result = await analyzeArticle(
      { ...input, text: `${FIXTURE_ARTICLE} Paragraph ${++text} makes this a new text.` },
      deps(),
    );
    return result.saved!.id;
  };
  let minute = 0;
  const job = (account: string, result: unknown) =>
    db.insert(schema.jobs).values({
      id: newPublicId(),
      kind: 'analyze',
      state: 'done',
      requester: 'account:' + account,
      input: {},
      result,
      // Jobs are recorded in the order they are made here.
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, minute++)),
    });

  it('lets only the account whose examination made it delete it', async () => {
    const id = await reading();
    await job('maker', { result: { saved: { id, cached: false } } });
    // Someone who later got the same reading from the cache did not make it.
    await job('reader', { result: { saved: { id, cached: true } } });
    expect(await madeReport(db, id, 'reader')).toBe(false);
    expect(await madeReport(db, id, 'maker')).toBe(true);
    expect(await deleteReport(db, id, 'reader')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await getReport(db, id)).not.toBeNull();
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: true });
    expect(await getReport(db, id)).toBeNull();
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: false, reason: 'not_found' });
  });

  it('still knows the maker once the job is scrubbed to its link', async () => {
    const id = await reading();
    await job('maker', { savedId: id, cached: false });
    // A second account that hit the cache cannot delete, scrubbed or not.
    await job('reader', { savedId: id, cached: true });
    await job('later', { result: { saved: { id, cached: true } } });
    expect(await madeReport(db, id, 'maker')).toBe(true);
    expect(await madeReport(db, id, 'reader')).toBe(false);
    expect(await madeReport(db, id, 'later')).toBe(false);
    expect(await madeReport(db, id, 'stranger')).toBe(false);
    expect(await deleteReport(db, id, 'reader')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: true });
  });

  it('follows a real job through the scrub: the maker can delete after the page has the reading', async () => {
    const id = await reading();
    const done = async (account: string, cached: boolean) => {
      const jobId = await enqueueJob(db, {
        kind: 'analyze',
        requester: 'account:' + account,
        input: {},
      });
      await db.update(schema.jobs).set({ state: 'running' }).where(eq(schema.jobs.id, jobId));
      await finishJob(db, jobId, { result: { sourceText: 'The article.', saved: { id, cached } } });
      await scrubReadings(db, { id: jobId });
      expect(JSON.stringify((await getJob(db, jobId))?.result)).not.toContain('The article.');
    };
    await done('maker', false);
    await done('reader', true);
    expect(await madeReport(db, id, 'reader')).toBe(false);
    expect(await madeReport(db, id, 'maker')).toBe(true);
  });

  it('reads a job scrubbed before the flag was kept by order: the first job made the reading', async () => {
    const id = await reading();
    const other = await reading();
    await job('maker', { savedId: id });
    await job('reader', { savedId: id });
    await job('reader', { savedId: other });
    await job('maker', { savedId: other });
    expect(await madeReport(db, id, 'maker')).toBe(true);
    expect(await madeReport(db, id, 'reader')).toBe(false);
    // Each reading is judged by its own jobs.
    expect(await madeReport(db, other, 'reader')).toBe(true);
    expect(await madeReport(db, other, 'maker')).toBe(false);
    expect(await deleteReport(db, id, 'reader')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: true });
  });

  it('gives an old link-only job no claim when an earlier job, of any shape, led to the reading', async () => {
    const id = await reading();
    await job('first', { result: { saved: { id, cached: false } } });
    await job('old', { savedId: id });
    expect(await madeReport(db, id, 'old')).toBe(false);
    expect(await madeReport(db, id, 'first')).toBe(true);

    // A job that failed, or is still running, is no record of anything.
    const next = await reading();
    await db.insert(schema.jobs).values({
      id: newPublicId(),
      kind: 'analyze',
      state: 'failed',
      requester: 'account:broken',
      input: {},
      result: { savedId: next },
      createdAt: new Date(Date.UTC(2025, 0, 1)),
    });
    await job('old', { savedId: next });
    expect(await madeReport(db, next, 'broken')).toBe(false);
    expect(await madeReport(db, next, 'old')).toBe(true);
  });
});
