import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import * as schema from '@/lib/db/schema';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import type { RewriteResult } from '@/lib/rewrite/run';

import { attachReportProfiles, attachSimulation, loadFreshProfile } from './attach';
import {
  backfillSimulations,
  getProfile,
  getSimulation,
  listProfiles,
  profileMaterial,
} from './store';
import type { Fetch } from './wikidata';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
}, 30_000);
afterAll(() => pg.close());

const items: Record<
  string,
  { label: string; description?: string; claims: Record<string, string[]> }
> = {
  Q100: {
    label: 'Erika Beispiel',
    description: 'Swiss entrepreneur',
    claims: { P31: ['Q5'], P106: ['Q131524'] },
  },
  Q200: {
    label: 'Dana Muster',
    description: 'Swiss journalist',
    claims: { P31: ['Q5'], P106: ['Q1930187'] },
  },
  Q300: { label: 'Der Bote', description: 'Swiss online magazine', claims: { P31: ['Q41298'] } },
  // A person who shares the outlet's name must never become the outlet.
  Q301: { label: 'Der Bote', description: 'fictional messenger', claims: { P31: ['Q5'] } },
};

const world: Fetch = (async (input: string | URL | Request) => {
  const url = new URL(String(input));
  if (url.hostname === 'query.wikidata.org')
    return Response.json({
      results: {
        bindings: [
          { w: { value: 'http://www.wikidata.org/entity/Q9' }, wLabel: { value: 'Ein Buch' } },
        ],
      },
    });
  if (url.hostname === 'archive.org') return Response.json({ response: { docs: [] } });
  if (url.hostname.endsWith('wikipedia.org')) return Response.json({ extract: 'Opening.' });
  if (url.searchParams.get('action') === 'wbsearchentities') {
    const wanted = url.searchParams.get('search');
    return Response.json({
      search: Object.entries(items)
        .filter(([, item]) => item.label === wanted)
        .map(([id, item]) => ({ id, label: item.label })),
    });
  }
  const ids = url.searchParams.get('ids')!.split('|');
  return Response.json({
    entities: Object.fromEntries(
      ids
        .filter((id) => items[id])
        .map((id) => [
          id,
          {
            id,
            labels: { en: { value: items[id]!.label } },
            descriptions: items[id]!.description ? { en: { value: items[id]!.description } } : {},
            claims: Object.fromEntries(
              Object.entries(items[id]!.claims).map(([property, values]) => [
                property,
                values.map((qid) => ({
                  mainsnak: { datavalue: { value: { id: qid } } },
                  rank: 'normal',
                })),
              ]),
            ),
            sitelinks: {},
          },
        ]),
    ),
  });
}) as Fetch;

async function report() {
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
  return { id: await saveReport(db, result), result };
}

const written: RewriteResult = {
  title: 'Eine Antwort',
  text: 'Erster Absatz.\n\nZweiter Absatz.',
  label: 'Simulation · nicht von Erika Beispiel geschrieben oder freigegeben.',
  simulated: true,
  factDiff: null,
  evidence: null,
  voiceNotes: null,
  modelId: null,
  promptVersion: 'rewrite@test',
};
const voice = { kind: 'person' as const, name: 'Erika Beispiel', qid: 'Q100' };

describe('profiles', () => {
  it('gives a simulated person a profile and keeps the labelled text on it', async () => {
    const { id: reportId } = await report();
    const rewriteId = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full' },
      written,
    );
    const qid = await attachSimulation(db, {
      voice,
      personDescription: 'Swiss entrepreneur',
      reportId,
      rewriteId,
    });
    expect(qid).toBe('Q100');
    // Asking twice ties it once.
    await attachSimulation(db, { voice, personDescription: null, reportId, rewriteId });

    const material = await profileMaterial(db, 'Q100');
    expect(material.simulations).toHaveLength(1);
    expect(material.simulations[0]).toMatchObject({
      rewriteId,
      title: 'Eine Antwort',
      label: written.label,
      // The reading came from pasted text: unlisted, so the profile does not link it.
      about: { reportId: null },
    });
    expect(await getSimulation(db, 'Q100', rewriteId)).toMatchObject({ text: written.text });
    // A simulation is reachable only through the profile it belongs to.
    expect(await getSimulation(db, 'Q200', rewriteId)).toBeNull();
    expect(await getSimulation(db, "Q1'; drop table", rewriteId)).toBeNull();
  });

  it('gives the author and the outlet of a reading a profile, and lists only public readings', async () => {
    const { id: reportId, result } = await report();
    const byline = { authors: ['Dana Muster', 'Niemand Bekannt'], publication: 'Der Bote' };
    const attached = await attachReportProfiles(
      db,
      reportId,
      { report: { ...result.report, byline: { ...result.report.byline, ...byline } } },
      world,
    );
    expect(attached).toEqual(['Q300', 'Q200']);
    // A second pass (the same reading from the cache) looks nothing up again.
    const never: Fetch = (() => {
      throw new Error('no lookup expected');
    }) as Fetch;
    expect(await attachReportProfiles(db, reportId, result, never)).toEqual([]);
    expect(await getProfile(db, 'Q200')).toMatchObject({ kind: 'person', label: 'Dana Muster' });
    expect(await getProfile(db, 'Q300')).toMatchObject({ kind: 'outlet', label: 'Der Bote' });
    expect(await getProfile(db, 'Q301')).toBeNull();

    expect((await profileMaterial(db, 'Q200')).readings).toEqual([]);
    await db
      .update(schema.savedReports)
      .set({ visibility: 'public' })
      .where(eq(schema.savedReports.id, reportId));
    expect((await profileMaterial(db, 'Q200')).readings).toMatchObject([
      { relation: 'author', reportId },
    ]);
    expect((await profileMaterial(db, 'Q300')).readings).toMatchObject([
      { relation: 'outlet', reportId },
    ]);

    const list = await listProfiles(db);
    expect(list.find((item) => item.qid === 'Q200')).toMatchObject({ readings: 1, simulations: 0 });
    expect(list.find((item) => item.qid === 'Q100')).toMatchObject({ simulations: 1 });
  });

  it('says who asked for a simulation or brought it, and when nobody signed in', async () => {
    const { id: reportId } = await report();
    await pg.exec(
      `insert into "users" (id, name, email) values ('user_g', 'G. Leser', 'g@example.org')`,
    );
    const asked = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full', authorId: 'user_g' },
      written,
    );
    const brought = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full', authorId: 'user_g' },
      { ...written, promptVersion: 'supplied@2' },
    );
    const nobody = await saveRewrite(
      db,
      { reportId, form: 'response', voice, length: 'full' },
      written,
    );
    for (const rewriteId of [asked, brought, nobody])
      await attachSimulation(db, { voice, personDescription: null, reportId, rewriteId });
    const by = new Map(
      (await profileMaterial(db, 'Q100')).simulations.map((item) => [item.rewriteId, item]),
    );
    expect(by.get(asked)).toMatchObject({ authorName: 'G. Leser', supplied: false });
    expect(by.get(brought)).toMatchObject({ authorName: 'G. Leser', supplied: true });
    expect(by.get(nobody)).toMatchObject({ authorName: null, supplied: false });
    expect(await getSimulation(db, 'Q100', asked)).toMatchObject({ authorName: 'G. Leser' });
  });

  it('ties simulations written before profiles existed, once', async () => {
    const { id: reportId } = await report();
    const old = { kind: 'person' as const, name: 'Dana Muster', qid: 'Q200' };
    const rewriteId = await saveRewrite(
      db,
      { reportId, form: 'response', voice: old, length: 'short' },
      written,
    );
    expect(await backfillSimulations(db)).toBe(1);
    expect(await backfillSimulations(db)).toBe(0);
    expect((await profileMaterial(db, 'Q200')).simulations).toMatchObject([{ rewriteId }]);
  });

  it('reads the public record and works once, then serves them from the profile', async () => {
    let calls = 0;
    const counting: Fetch = ((...args: Parameters<Fetch>) => {
      calls++;
      return world(...args);
    }) as Fetch;
    const first = await loadFreshProfile(db, 'Q100', counting);
    expect(first?.record).toMatchObject({ qid: 'Q100', kind: 'person' });
    expect(first?.works?.written.map((work) => work.title)).toEqual(['Ein Buch']);
    const after = calls;
    expect(after).toBeGreaterThan(0);
    await loadFreshProfile(db, 'Q100', counting);
    expect(calls).toBe(after);
    expect(await loadFreshProfile(db, 'Q999', counting)).toBeNull();
  });

  it('computes factual track records and records deduplicated cited positions for public readings', async () => {
    const { citedPositions, promptPositions, recordCitedPositions } =
      await import('@/lib/claims/voice');
    const { profileTrackRecord } = await import('./store');
    const before = await profileTrackRecord(db, 'Q300');
    const freshResult = await analyzeArticle(
      {
        mode: 'text',
        url: null,
        text: FIXTURE_ARTICLE + '\n\nZusätzlicher Absatz für einen eigenen Bericht.',
        outputLanguage: 'de',
      },
      {
        readSource: async () => ({ ok: false, url: '', reason: '' }),
        complete: async (_m, pass) => ({
          text: JSON.stringify(pass === 'reading' ? FIXTURE_READING : FIXTURE_ASSESSMENT),
          modelId: null,
        }),
      },
    );
    const reportId = await saveReport(db, freshResult);
    // Unlisted readings do not change the public track record.
    await attachReportProfiles(
      db,
      reportId,
      {
        report: {
          ...freshResult.report,
          byline: {
            ...freshResult.report.byline,
            authors: ['Dana Muster'],
            publication: 'Der Bote',
          },
        },
        origin: freshResult.origin,
      },
      world,
    );
    expect((await profileTrackRecord(db, 'Q300'))?.readings ?? 0).toBe(before?.readings ?? 0);

    // Mark the reading public: the track record increments.
    await db
      .update(schema.savedReports)
      .set({ visibility: 'public', url: 'https://example.org/story-1' })
      .where(eq(schema.savedReports.id, reportId));
    const record = await profileTrackRecord(db, 'Q300');
    expect(record).toMatchObject({
      readings: (before?.readings ?? 0) + 1,
      claims: (before?.claims ?? 0) + freshResult.report.claims.length,
    });

    const added = await recordCitedPositions(db, 'Q300', [
      {
        text: 'Housing supply elasticity determines long-run rent responses.',
        sourceUrl: 'https://example.org/story-1',
        sourceTitle: 'Story 1',
        passage: 'Supply elasticity determines long-run rent responses.',
      },
      {
        text: 'Housing supply elasticity determines long-run rent responses.',
        sourceUrl: 'https://example.org/story-1',
        sourceTitle: 'Story 1',
        passage: null,
      },
    ]);
    expect(added).toBe(1);
    expect(await citedPositions(db, 'Q300')).toHaveLength(1);
    expect(await promptPositions(db, 'Q300')).toMatchObject([
      {
        origin: 'cited',
        text: 'Housing supply elasticity determines long-run rent responses.',
        source: 'Story 1',
      },
    ]);

    // Custom outlet simulation with QID links directly without preset.
    const customRewriteId = await saveRewrite(
      db,
      {
        reportId,
        form: 'rewrite',
        voice: { kind: 'outlet', outlet: null, name: 'Der Bote', qid: 'Q300' },
        length: 'short',
      },
      written,
    );
    const linked = await attachSimulation(
      db,
      {
        voice: { kind: 'outlet', outlet: null, name: 'Der Bote', qid: 'Q300' },
        personDescription: null,
        reportId,
        rewriteId: customRewriteId,
      },
      world,
    );
    expect(linked).toBe('Q300');
  });
});
