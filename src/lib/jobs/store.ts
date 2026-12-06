/**
 * Jobs: units of model work taken out of the web request. Postgres is the
 * queue (`FOR UPDATE SKIP LOCKED`), so any number of workers can share it
 * without new infrastructure, and the same rows are the shared count that
 * limits per account are read from.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, count, eq, gte, lt, min, ne, sql } from 'drizzle-orm';

import { jobs, type JobRow } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

export const JOB_KINDS = ['rewrite', 'analyze'] as const;
export type JobKind = (typeof JOB_KINDS)[number];
export type JobState = 'queued' | 'running' | 'done' | 'failed';

/** A job is taken up again if its worker held it this long without finishing. */
export const LEASE_MS = 3 * 60_000;
/** Taken up at most this often; then it fails for good. */
export const MAX_ATTEMPTS = 2;

export interface JobError {
  status: number;
  message: string;
  extra?: Record<string, unknown>;
}

export async function enqueueJob(
  db: Db,
  input: { kind: JobKind; requester: string; input: unknown },
): Promise<string> {
  const id = createId();
  await db.insert(jobs).values({
    id,
    kind: input.kind,
    state: 'queued',
    requester: input.requester,
    input: input.input,
  });
  return id;
}

/**
 * The oldest job waiting, or one whose worker stopped, taken under a lease.
 * Two workers never take the same job.
 */
export async function claimNextJob(db: Db, now = new Date()): Promise<JobRow | null> {
  const lease = new Date(now.getTime() + LEASE_MS);
  const result = await db.execute(sql`
    update "Job" set
      "state" = 'running',
      "attempts" = "attempts" + 1,
      "lockedUntil" = ${lease.toISOString()}::timestamp,
      "startedAt" = coalesce("startedAt", ${now.toISOString()}::timestamp)
    where "id" = (
      select "id" from "Job"
      where (
          ("state" = 'queued' and ("lockedUntil" is null or "lockedUntil" < ${now.toISOString()}::timestamp))
          or ("state" = 'running' and "lockedUntil" < ${now.toISOString()}::timestamp)
        )
        and "attempts" < ${MAX_ATTEMPTS}
      order by "createdAt"
      for update skip locked
      limit 1
    )
    returning "id"`);
  const rows = (result as unknown as { rows: { id: string }[] }).rows;
  const id = rows[0]?.id;
  return id ? getJob(db, id) : null;
}

export async function getJob(db: Db, id: string): Promise<JobRow | null> {
  if (!/^[a-z0-9]{20,32}$/.test(id)) return null;
  const [row] = await db.select().from(jobs).where(eq(jobs.id, id)).limit(1);
  return row ?? null;
}

// A finished job keeps no input: for a reading that is the article text, which
// BiasLens does not store. The input is replaced by an empty object.
export async function finishJob(db: Db, id: string, result: unknown): Promise<void> {
  await db
    .update(jobs)
    .set({
      state: 'done',
      result,
      error: null,
      input: {},
      stage: null,
      finishedAt: new Date(),
      lockedUntil: null,
    })
    .where(eq(jobs.id, id));
}

/**
 * Put a running job back in the queue until `until`, without using up one of
 * its attempts: the work waits for a moment, it did not fail. The stage says
 * why, for the page that follows the job.
 */
export async function deferJob(db: Db, id: string, until: Date, stage: string): Promise<void> {
  await db
    .update(jobs)
    .set({
      state: 'queued',
      lockedUntil: until,
      stage,
      attempts: sql`greatest(${jobs.attempts} - 1, 0)`,
    })
    .where(eq(jobs.id, id));
}

export async function failJob(db: Db, id: string, error: JobError): Promise<void> {
  await db
    .update(jobs)
    .set({
      state: 'failed',
      error,
      input: {},
      stage: null,
      finishedAt: new Date(),
      lockedUntil: null,
    })
    .where(eq(jobs.id, id));
}

/** Where running work stands, for the page that follows it. */
export async function setStage(db: Db, id: string, stage: string): Promise<void> {
  await db
    .update(jobs)
    .set({ stage })
    .where(and(eq(jobs.id, id), eq(jobs.state, 'running')));
}

/**
 * A finished reading keeps only its link: the report carries the article
 * text for the page that asked, and once that page has it (or an hour has
 * passed) the text goes. What stays is `{ savedId, cached }`: the reading the
 * job led to and whether the job made it (`cached: false`) or was served a
 * copy. `madeReport` reads both to tell who may delete the reading.
 */
export async function scrubReadings(
  db: Db,
  input: { id?: string; olderThan?: Date } = {},
): Promise<void> {
  const done = and(eq(jobs.kind, 'analyze'), eq(jobs.state, 'done'));
  const rows = await db
    .select({ id: jobs.id, result: jobs.result })
    .from(jobs)
    .where(
      input.id
        ? and(done, eq(jobs.id, input.id))
        : and(done, lt(jobs.finishedAt, input.olderThan ?? new Date(Date.now() - 60 * 60_000))),
    )
    .limit(200);
  for (const row of rows) {
    const result = row.result as {
      result?: { saved?: { id: string; cached?: boolean } | null };
    } | null;
    if (!result?.result) continue;
    const saved = result.result.saved;
    await db
      .update(jobs)
      .set({
        result: {
          savedId: saved?.id ?? null,
          // Only a job that says so made the reading; one without the flag did not.
          cached: saved ? saved.cached !== false : null,
        },
      })
      .where(eq(jobs.id, row.id));
  }
}

/** Jobs whose worker stopped too often: failed, so the page stops waiting. */
export async function failAbandoned(db: Db, now = new Date()): Promise<void> {
  await db
    .update(jobs)
    .set({
      state: 'failed',
      error: {
        status: 503,
        message: 'The work stopped twice before it finished. Please try again.',
      },
      finishedAt: now,
      lockedUntil: null,
    })
    .where(
      and(eq(jobs.state, 'running'), lt(jobs.lockedUntil, now), gte(jobs.attempts, MAX_ATTEMPTS)),
    );
}

/** How many jobs wait before this one: what the page shows while it waits. */
export async function aheadOf(db: Db, job: Pick<JobRow, 'createdAt'>): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(jobs)
    .where(and(eq(jobs.state, 'queued'), lt(jobs.createdAt, job.createdAt)));
  return row?.n ?? 0;
}

/**
 * How much of an allowance a requester used in the window, and when the
 * oldest counted job leaves it. Failed jobs do not count against anyone.
 */
export async function usage(
  db: Db,
  requester: string,
  windowMs: number,
  now = new Date(),
  kind: JobKind = 'rewrite',
): Promise<{ used: number; oldest: Date | null }> {
  const since = new Date(now.getTime() - windowMs);
  const [row] = await db
    .select({ used: count(), oldest: min(jobs.createdAt) })
    .from(jobs)
    .where(
      and(
        eq(jobs.requester, requester),
        eq(jobs.kind, kind),
        gte(jobs.createdAt, since),
        ne(jobs.state, 'failed'),
      ),
    );
  return { used: row?.used ?? 0, oldest: row?.oldest ?? null };
}
