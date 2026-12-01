import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { analyzeArticle } from '@/lib/analysis/run';
import { FIXTURE_ARTICLE, FIXTURE_ASSESSMENT, FIXTURE_READING } from '@/lib/analysis/test-fixture';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import * as schema from '@/lib/db/schema';
import { ensureProfile, getSimulation, linkProfile, profileMaterial } from '@/lib/entities/store';
import { saveReport, saveRewrite, type Db } from '@/lib/reports/store';
import { rewriteLabel, type RewriteResult } from '@/lib/rewrite/run';

import { revokeClaim, startClaim, verifyClaim } from './store';
import {
  labelFor,
  NotOwner,
  OWNER_PROMPT_VERSION,
  promptPositions,
  publishOwnAnswer,
  recordPosition,
  revokeClaimAsWrong,
  setApproval,
  statedPositions,
  statePosition,
  voiceItems,
  withdrawPosition,
} from './voice';

const pg = new PGlite();
const db = drizzle(pg, { schema }) as unknown as Db;

const voice = { kind: 'person' as const, name: 'Erika Beispiel', qid: 'Q100' };
const written: RewriteResult = {
  title: 'Eine Antwort',
  text: 'Erster Absatz.\n\nZweiter Absatz.',
  label: rewriteLabel(voice, 'de'),
  simulated: true,
  factDiff: null,
  evidence: null,
  voiceNotes: null,
  modelId: null,
  promptVersion: 'rewrite@test',
};
let reportId = '';
let claimId = '';

async function simulation(): Promise<string> {
  const id = await saveRewrite(db, { reportId, form: 'response', voice, length: 'full' }, written);
  await linkProfile(db, { qid: 'Q100', relation: 'simulated', reportId, rewriteId: id });
  return id;
}

beforeAll(async () => {
  const directory = new URL('../../../drizzle/', import.meta.url);
  for (const name of (await readdir(directory))
    .filter((file) => /^\d{4}_.*\.sql$/.test(file))
    .sort()) {
    await pg.exec(await readFile(new URL(name, directory), 'utf8'));
  }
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
  reportId = await saveReport(db, result);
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
  claimId = claim.id;
}, 30_000);
afterAll(() => pg.close());

describe('labels', () => {
  const base = {
    voice,
    promptVersion: 'rewrite@1.8',
    approvedAt: null,
    claimId: null,
    revisesId: null,
  };
  it('never says a person wrote a text unless it is their own answer', () => {
    for (const promptVersion of ['rewrite@1.8', 'supplied@2']) {
      for (const state of [{}, { claimId: 'c' }, { claimId: 'c', revisesId: 'r' }]) {
        const label = labelFor({ ...base, promptVersion, ...state }, 'en');
        expect(label).not.toBe(rewriteCopy('en').labels.personOwn('Erika Beispiel'));
        expect(label).toMatch(/AI/);
      }
    }
    expect(labelFor({ ...base, promptVersion: OWNER_PROMPT_VERSION, claimId: 'c' }, 'en')).toBe(
      'Written by Erika Beispiel, who holds this profile. Not written by AI.',
    );
  });
  it('says approved, with the date, and still that AI wrote it', () => {
    const label = labelFor(
      { ...base, approvedAt: new Date('2026-11-30T10:00:00Z'), claimId: 'c' },
      'en',
    );
    expect(label).toContain('approved by Erika Beispiel on 30 November 2026');
    expect(label).toContain('Written by AI');
  });
});

describe('the holder', () => {
  it('approves a simulation of themselves and can take it back; nobody else can', async () => {
    const id = await simulation();
    await expect(
      setApproval(db, { accountId: 'stranger', rewriteId: id, approved: true }),
    ).rejects.toBeInstanceOf(NotOwner);
    const label = await setApproval(db, { accountId: 'erika', rewriteId: id, approved: true });
    expect(label).toContain('von Erika Beispiel am');
    const shown = await getSimulation(db, 'Q100', id);
    expect(shown).toMatchObject({ claimId, label });
    expect(shown!.approvedAt).toBeInstanceOf(Date);
    expect(
      (await profileMaterial(db, 'Q100')).simulations.find((s) => s.rewriteId === id)?.approved,
    ).toBe(true);
    const back = await setApproval(db, { accountId: 'erika', rewriteId: id, approved: false });
    expect(back).toBe(rewriteLabel(voice, 'de'));
  });

  it('publishes their own answer; a stranger cannot, by any account', async () => {
    const input = {
      qid: 'Q100',
      name: 'Erika Beispiel',
      reportId,
      title: 'Meine Antwort',
      text: 'Das sage ich selbst dazu, in meinen eigenen Worten.',
    };
    await expect(publishOwnAnswer(db, { ...input, accountId: 'stranger' })).rejects.toBeInstanceOf(
      NotOwner,
    );
    await expect(publishOwnAnswer(db, { ...input, accountId: 'rival' })).rejects.toBeInstanceOf(
      NotOwner,
    );
    const id = await publishOwnAnswer(db, { ...input, accountId: 'erika' });
    const answer = await getSimulation(db, 'Q100', id);
    expect(answer).toMatchObject({
      simulated: false,
      promptVersion: OWNER_PROMPT_VERSION,
      claimId,
    });
    expect(answer!.label).toContain('Geschrieben von Erika Beispiel');
    const material = await profileMaterial(db, 'Q100');
    expect(material.answers.map((a) => a.rewriteId)).toContain(id);
    expect(material.simulations.map((s) => s.rewriteId)).not.toContain(id);
    expect((await voiceItems(db, 'Q100')).find((item) => item.id === id)?.state).toBe('yours');
  });

  it('keeps what the holder says as stated, and what a reader says as changed, which never reaches a prompt', async () => {
    const id = await simulation();
    expect(
      await recordPosition(db, {
        qid: 'Q100',
        accountId: 'erika',
        text: 'Ich bin für tiefere Mieten.',
        passage: 'Erster Absatz.',
        rewriteId: id,
      }),
    ).toBe('stated');
    expect(
      await recordPosition(db, {
        qid: 'Q100',
        accountId: 'stranger',
        text: 'Sie ist gegen alles.',
        passage: null,
        rewriteId: id,
      }),
    ).toBe('changed');
    expect(
      await recordPosition(db, {
        qid: 'Q100',
        accountId: null,
        text: 'Anonym geändert.',
        passage: null,
        rewriteId: id,
      }),
    ).toBe('changed');
    const given = await promptPositions(db, 'Q100');
    expect(given.map((p) => p.text)).toEqual(['Ich bin für tiefere Mieten.']);
    const [stated] = await statedPositions(db, 'Q100');
    await expect(
      withdrawPosition(db, { accountId: 'stranger', positionId: stated!.id }),
    ).rejects.toBeInstanceOf(NotOwner);
    await withdrawPosition(db, { accountId: 'erika', positionId: stated!.id });
    expect(await promptPositions(db, 'Q100')).toEqual([]);
  });

  it('keeps a position the holder states directly, and refuses anyone else', async () => {
    await statePosition(db, {
      accountId: 'erika',
      qid: 'Q100',
      text: 'Schulen brauchen kleinere Klassen.',
    });
    expect((await promptPositions(db, 'Q100')).map((p) => [p.origin, p.text])).toContainEqual([
      'stated',
      'Schulen brauchen kleinere Klassen.',
    ]);
    await expect(
      statePosition(db, { accountId: 'stranger', qid: 'Q100', text: 'Sie ist gegen alles.' }),
    ).rejects.toBeInstanceOf(NotOwner);
    const [kept] = await statedPositions(db, 'Q100');
    await withdrawPosition(db, { accountId: 'erika', positionId: kept!.id });
  });
});

describe('a claim that ends', () => {
  it('keeps everything when the holder gives the profile up', async () => {
    const id = await simulation();
    await setApproval(db, { accountId: 'erika', rewriteId: id, approved: true });
    await revokeClaim(db, claimId, 'erika');
    expect((await getSimulation(db, 'Q100', id))!.approvedAt).toBeInstanceOf(Date);
  });

  it('undoes everything done under a claim found to be wrong', async () => {
    // A second holder, later found not to be Erika.
    const claim = await startClaim(db, {
      qid: 'Q100',
      accountId: 'impostor',
      address: { method: 'website', address: 'https://erika.example/', source: 'x' },
    });
    expect(await verifyClaim(db, claim.id, 'https://erika.example/')).toBe(true);
    const approvedId = await simulation();
    await setApproval(db, { accountId: 'impostor', rewriteId: approvedId, approved: true });
    const answerId = await publishOwnAnswer(db, {
      accountId: 'impostor',
      qid: 'Q100',
      name: 'Erika Beispiel',
      reportId,
      title: 'Falsch',
      text: 'Das hat nicht Erika geschrieben, sondern jemand anderes.',
    });
    await recordPosition(db, {
      qid: 'Q100',
      accountId: 'impostor',
      text: 'Eine falsche Position.',
      passage: null,
      rewriteId: approvedId,
    });
    expect((await promptPositions(db, 'Q100')).map((p) => p.text)).toContain(
      'Eine falsche Position.',
    );

    await revokeClaimAsWrong(db, claim.id);

    const approved = await getSimulation(db, 'Q100', approvedId);
    expect(approved).toMatchObject({
      approvedAt: null,
      claimId: null,
      label: rewriteLabel(voice, 'de'),
    });
    expect(await getSimulation(db, 'Q100', answerId)).toBeNull();
    expect((await profileMaterial(db, 'Q100')).answers.map((a) => a.rewriteId)).not.toContain(
      answerId,
    );
    expect(await promptPositions(db, 'Q100')).toEqual([]);
    const [row] = await db
      .select()
      .from(schema.profileClaims)
      .where(eq(schema.profileClaims.id, claim.id));
    expect(row).toMatchObject({ state: 'revoked', revokedReason: 'wrong' });
  });
});
