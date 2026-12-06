import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import * as schema from '@/lib/db/schema';

import {
  createReply,
  deleteReport,
  findCachedReport,
  getReply,
  getReport,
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
  it('lets only the account whose examination made it delete it', async () => {
    const result = await analyzeArticle(
      { ...input, text: FIXTURE_ARTICLE + ' A second paragraph makes this a new text.' },
      deps(),
    );
    const id = result.saved!.id;
    await db.insert(schema.jobs).values({
      id: newPublicId(),
      kind: 'analyze',
      state: 'done',
      requester: 'account:maker',
      input: {},
      result: { result: { saved: { id, cached: false } } },
    });
    // Someone who later got the same reading from the cache did not make it.
    await db.insert(schema.jobs).values({
      id: newPublicId(),
      kind: 'analyze',
      state: 'done',
      requester: 'account:reader',
      input: {},
      result: { result: { saved: { id, cached: true } } },
    });
    expect(await deleteReport(db, id, 'reader')).toEqual({ ok: false, reason: 'forbidden' });
    expect(await getReport(db, id)).not.toBeNull();
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: true });
    expect(await getReport(db, id)).toBeNull();
    expect(await deleteReport(db, id, 'maker')).toEqual({ ok: false, reason: 'not_found' });
  });
});
