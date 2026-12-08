import { readdir, readFile } from 'node:fs/promises';

import { PGlite } from '@electric-sql/pglite';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import * as schema from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { ALLOWANCE, ALLOWANCES, checkAllowance, requesterKey } from './allowance';
import {
  aheadOf,
  claimNextJob,
  enqueueJob,
  finishJob,
  getJob,
  LEASE_MS,
  MAX_ATTEMPTS,
  scrubReadings,
  setStage,
} from './store';
import { JobDeferred, JobFailure, runOne } from './worker';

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
beforeEach(() => pg.exec('delete from "Job"'));
afterAll(() => pg.close());

describe('the queue', () => {
  it('hands out the oldest job once, and says how many wait ahead', async () => {
    const first = await enqueueJob(db, {
      kind: 'rewrite',
      requester: 'account:a',
      input: { n: 1 },
    });
    const second = await enqueueJob(db, {
      kind: 'rewrite',
      requester: 'account:a',
      input: { n: 2 },
    });
    expect(await aheadOf(db, (await getJob(db, second))!)).toBe(1);
    const [a, b, c] = await Promise.all([claimNextJob(db), claimNextJob(db), claimNextJob(db)]);
    expect([a?.id, b?.id, c?.id].filter(Boolean).sort()).toEqual([first, second].sort());
    expect(a?.state).toBe('running');
  });

  it('takes up a job again when its worker stopped, and fails it after the second time', async () => {
    const id = await enqueueJob(db, { kind: 'rewrite', requester: 'account:a', input: {} });
    const now = new Date();
    expect((await claimNextJob(db, now))?.id).toBe(id);
    expect(await claimNextJob(db, now)).toBeNull();
    const later = new Date(now.getTime() + LEASE_MS + 1_000);
    expect((await claimNextJob(db, later))?.attempts).toBe(MAX_ATTEMPTS);
    const muchLater = new Date(later.getTime() + LEASE_MS + 1_000);
    expect(await claimNextJob(db, muchLater)).toBeNull();
  });
});

describe('the worker', () => {
  it('stores what a job produced, or why it failed, in words for the person who asked', async () => {
    const good = await enqueueJob(db, { kind: 'rewrite', requester: 'account:a', input: { n: 1 } });
    const bad = await enqueueJob(db, { kind: 'rewrite', requester: 'account:a', input: { n: 2 } });
    const handlers = {
      rewrite: async (_db: Db, job: schema.JobRow) => {
        if ((job.input as { n: number }).n === 2)
          throw new JobFailure({
            status: 422,
            message: 'Not that one.',
            extra: { reason: 'refused' },
          });
        return { rewrite: { id: 'r1' } };
      },
    };
    expect(await runOne(db, handlers)).toBe(true);
    expect(await runOne(db, handlers)).toBe(true);
    expect(await runOne(db, handlers)).toBe(false);
    expect(await getJob(db, good)).toMatchObject({
      state: 'done',
      result: { rewrite: { id: 'r1' } },
    });
    expect(await getJob(db, bad)).toMatchObject({
      state: 'failed',
      error: { status: 422, message: 'Not that one.', extra: { reason: 'refused' } },
    });
  });

  it('never shows a person an internal error', async () => {
    const id = await enqueueJob(db, { kind: 'rewrite', requester: 'account:a', input: {} });
    await runOne(db, {
      rewrite: async () => {
        throw new Error('connection reset by peer at 10.0.0.3');
      },
    });
    const job = await getJob(db, id);
    expect(job?.state).toBe('failed');
    expect(JSON.stringify(job?.error)).not.toContain('10.0.0.3');
  });
});

describe('a job that waits', () => {
  it('goes back in the queue until its time, without using up an attempt, and says why', async () => {
    const id = await enqueueJob(db, { kind: 'rewrite', requester: 'account:a', input: {} });
    let runs = 0;
    const handlers = {
      rewrite: async () => {
        runs++;
        if (runs === 1) throw new JobDeferred(new Date(Date.now() + 60_000), 'waiting_for_model');
        return { ok: true };
      },
    };
    expect(await runOne(db, handlers)).toBe(true);
    const waiting = await getJob(db, id);
    expect(waiting).toMatchObject({ state: 'queued', stage: 'waiting_for_model', attempts: 0 });
    // Not taken again before its time.
    expect(await claimNextJob(db)).toBeNull();
    // After it, taken and finished.
    const later = new Date(Date.now() + 61_000);
    expect((await claimNextJob(db, later))?.id).toBe(id);
    await finishJob(db, id, { ok: true });
    expect((await getJob(db, id))?.state).toBe('done');
  });
});

describe('allowances', () => {
  it('counts per account, or per address under a hash that changes daily', () => {
    expect(requesterKey({ accountId: 'u1', address: '1.2.3.4' })).toBe('account:u1');
    const today = requesterKey(
      { accountId: null, address: '1.2.3.4' },
      new Date('2026-11-30T10:00:00Z'),
    );
    const tomorrow = requesterKey(
      { accountId: null, address: '1.2.3.4' },
      new Date('2026-12-01T10:00:00Z'),
    );
    expect(today).toMatch(/^address:[0-9a-f]{32}$/);
    expect(today).not.toContain('1.2.3.4');
    expect(tomorrow).not.toBe(today);
  });

  it('refuses past the day’s allowance with an honest time, and does not count failures', async () => {
    const requester = 'address:test';
    for (let index = 0; index < ALLOWANCE.address.limit; index++)
      await enqueueJob(db, { kind: 'rewrite', requester, input: {} });
    const refused = await checkAllowance(db, requester);
    expect(refused).toMatchObject({ allowed: false, signedIn: false });
    if (!refused.allowed) expect(refused.retryAfterSeconds).toBeGreaterThan(23 * 3600);
    // A failed job is not the person's fault and gives the allowance back.
    await db
      .update(schema.jobs)
      .set({ state: 'failed' })
      .where(eq(schema.jobs.requester, requester));
    expect(await checkAllowance(db, requester)).toMatchObject({ allowed: true });
    expect(await checkAllowance(db, 'account:someone')).toMatchObject({
      allowed: true,
      remaining: ALLOWANCE.account.limit - 1,
    });
  });
});

describe('readings as jobs', () => {
  it('keeps the article text only until the reading is done, and the result until the page has it', async () => {
    const id = await enqueueJob(db, {
      kind: 'analyze',
      requester: 'account:a',
      input: { input: { mode: 'text', text: 'Der ganze Artikel.' } },
    });
    await claimNextJob(db);
    await setStage(db, id, 'assessing');
    expect((await getJob(db, id))?.stage).toBe('assessing');
    await finishJob(db, id, {
      result: { sourceText: 'Der ganze Artikel.', saved: { id: 'r1', cached: false } },
    });
    const done = await getJob(db, id);
    expect(done).toMatchObject({ state: 'done', input: {}, stage: null });
    expect(JSON.stringify(done?.result)).toContain('Der ganze Artikel.');
    await scrubReadings(db, { id });
    // The link stays, and whether this job made the reading: that is who may delete it.
    expect((await getJob(db, id))?.result).toEqual({ savedId: 'r1', cached: false });
    // Scrubbing again changes nothing.
    await scrubReadings(db, { id });
    expect((await getJob(db, id))?.result).toEqual({ savedId: 'r1', cached: false });
  });

  it('keeps that a job was served a cached reading, and never reads a missing flag as "made it"', async () => {
    const finished = async (saved: unknown) => {
      const id = await enqueueJob(db, { kind: 'analyze', requester: 'account:b', input: {} });
      await claimNextJob(db);
      await finishJob(db, id, { result: { saved } });
      await scrubReadings(db, { id });
      return (await getJob(db, id))?.result;
    };
    expect(await finished({ id: 'r2', cached: true })).toEqual({ savedId: 'r2', cached: true });
    expect(await finished({ id: 'r3' })).toEqual({ savedId: 'r3', cached: true });
    expect(await finished(null)).toEqual({ savedId: null, cached: null });
  });

  it('counts readings and simulations against separate allowances', async () => {
    const requester = 'address:kinds';
    for (let index = 0; index < ALLOWANCES.analyze.address.limit; index++)
      await enqueueJob(db, { kind: 'analyze', requester, input: {} });
    expect(await checkAllowance(db, requester, new Date(), 'analyze')).toMatchObject({
      allowed: false,
    });
    expect(await checkAllowance(db, requester, new Date(), 'rewrite')).toMatchObject({
      allowed: true,
    });
  });
});
