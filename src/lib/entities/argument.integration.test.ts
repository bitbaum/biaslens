import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import * as schema from '@/lib/db/schema';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import { rewriteLabel, type RewriteResult } from '@/lib/rewrite/run';

import { argumentOf, recentArguments } from './store';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;
let reportId = '';

const person = (name: string) => ({ kind: 'person' as const, name, qid: null });
const result = (title: string, name: string): RewriteResult => ({
  title,
  text: `${title}. Ein Absatz.`,
  label: rewriteLabel(person(name), 'de'),
  simulated: true,
  factDiff: null,
  evidence: null,
  voiceNotes: null,
  modelId: 'groq/qwen/qwen3.8-27b',
  promptVersion: 'rewrite@test',
});
const write = (title: string, name: string, inReplyToId: string | null = null) =>
  saveRewrite(
    db,
    { reportId, form: 'response', voice: person(name), length: 'full', inReplyToId },
    result(title, name),
  );

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory)).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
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
  reportId = await saveReport(db, reading);
}, 30_000);
afterAll(() => pg.close());

describe('an argument between voices', () => {
  it('is read from any text in it: the first text, then each answer under the one it answers', async () => {
    const a = await write('Karp antwortet', 'Alex Karp');
    const b = await write('Thiel antwortet Karp', 'Peter Thiel', a);
    const c = await write('Arendt antwortet Thiel', 'Hannah Arendt', b);
    const d = await write('Yarvin antwortet Karp', 'Curtis Yarvin', a);
    const gone = await write('Zurückgezogen', 'Erika Beispiel', a);
    await write('Unter dem Zurückgezogenen', 'Peter Beispiel', gone);
    await db
      .update(schema.rewrites)
      .set({ withdrawnAt: new Date() })
      .where(eq(schema.rewrites.id, gone));
    // Something else on the same reading, not part of this argument.
    await write('Eine andere Antwort', 'Laura Rudas');

    for (const start of [a, c, d]) {
      const argument = await argumentOf(db, start);
      expect(argument?.items.map((item) => [item.title, item.depth])).toEqual([
        ['Karp antwortet', 0],
        ['Thiel antwortet Karp', 1],
        ['Arendt antwortet Thiel', 2],
        ['Yarvin antwortet Karp', 1],
      ]);
    }
    const argument = await argumentOf(db, c);
    expect(argument?.report.id).toBe(reportId);
    expect(argument?.items[2]?.inReplyToId).toBe(b);
    expect(await argumentOf(db, gone)).toBeNull();
  });

  it('keeps an answer when the text it answered is deleted, as a new start', async () => {
    const a = await write('Erste', 'Alex Karp');
    const b = await write('Zweite', 'Peter Thiel', a);
    await db.delete(schema.rewrites).where(eq(schema.rewrites.id, a));
    const argument = await argumentOf(db, b);
    expect(argument?.items.map((item) => [item.title, item.inReplyToId])).toEqual([
      ['Zweite', null],
    ]);
  });

  it('lists recent public multi-voice arguments grouped under their root turn', async () => {
    await db
      .update(schema.savedReports)
      .set({ visibility: 'public' })
      .where(eq(schema.savedReports.id, reportId));
    const root = await write('Opening', 'Elon Musk');
    await write('Reply', 'Dario Amodei', root);
    const list = await recentArguments(db, 10);
    const found = list.find((item) => item.rootId === root);
    expect(found).toBeDefined();
    expect(found?.turns).toBe(2);
    expect(found?.voices.map((v) => (v.kind === 'person' ? v.name : ''))).toEqual([
      'Elon Musk',
      'Dario Amodei',
    ]);
  });
});
