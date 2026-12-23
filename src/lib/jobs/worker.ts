/**
 * The worker: takes jobs from the `Job` table and runs them. It runs inside
 * the app's own server process, started on first use by the routes that queue
 * or follow work (`ensureWorker`), so the box needs no new service. After a
 * restart, the first page that follows a job starts it again. Because the
 * queue is Postgres with `SKIP LOCKED`, a second process or a separate worker
 * later needs no change here. A job whose worker stops is taken up again when
 * its lease runs out.
 */
import type { JobRow } from '@/lib/db/schema';
import { linkCooldown } from '@/lib/ai/capacity';
import { strongVoiceAvailable } from '@/lib/ai/voice-chain';
import { getReport, type Db } from '@/lib/reports/store';
import {
  executeRewrite,
  rewriteError,
  serverVoice,
  type RewriteContext,
} from '@/lib/rewrite/execute';

import { analysisDeps, describeFailure } from '@/lib/analysis/execute';
import { analyzeArticle } from '@/lib/analysis/run';
import type { AnalyzeInput } from '@/lib/analysis/input';

import {
  claimNextJob,
  failAbandoned,
  deferJob,
  failJob,
  finishJob,
  scrubReadings,
  setStage,
  type JobError,
} from './store';

export type JobHandler = (db: Db, job: JobRow) => Promise<unknown>;

/** A handler throws `JobFailure` to fail a job with words for the person who asked. */
export class JobFailure extends Error {
  constructor(readonly error: JobError) {
    super(error.message);
    this.name = 'JobFailure';
  }
}

export const HANDLERS: Record<string, JobHandler> = {
  analyze: async (db, job) => {
    const { input } = job.input as { input: AnalyzeInput };
    const signal = AbortSignal.timeout(140_000);
    try {
      const result = await analyzeArticle(
        input,
        analysisDeps(db, {
          signal,
          onStage: (stage) => void setStage(db, job.id, stage).catch(() => undefined),
        }),
      );
      return { result };
    } catch (error) {
      const failure = describeFailure(error, signal.aborted);
      throw new JobFailure({
        status: failure.status,
        message: failure.message,
        extra: { ...failure.params, code: failure.code },
      });
    }
  },
  rewrite: async (db, job) => {
    const { context } = job.input as { context: RewriteContext };
    const saved = await getReport(db, context.reportId);
    if (!saved)
      throw new JobFailure({
        status: 404,
        message: 'Unknown reading.',
        extra: { code: 'UNKNOWN_READING' },
      });
    const voice = await serverVoice(context);
    // A person's voice written by the weakest free model reads like a press
    // release. When only such models have room, the job waits a little for a
    // stronger one (and the page says so); after HOLD_MS it is written anyway.
    if (
      context.voice.kind === 'person' &&
      voice.tier === 'free' &&
      Date.now() - job.createdAt.getTime() < HOLD_MS
    ) {
      const open = linkCooldown.filter(voice.chain);
      if (open.length && !strongVoiceAvailable(open, context.length))
        throw new JobDeferred(new Date(Date.now() + RETRY_MS), 'waiting_for_model');
    }
    try {
      return {
        rewrite: await executeRewrite(
          db,
          saved.result,
          context,
          voice,
          AbortSignal.timeout(110_000),
        ),
      };
    } catch (error) {
      throw new JobFailure(rewriteError(error, voice.tier));
    }
  },
};

/** How long a person's voice may wait for a stronger free model, and how often it looks. */
export const HOLD_MS = 4 * 60_000;
const RETRY_MS = 45_000;

/** Thrown by a handler whose work should wait, not fail. */
export class JobDeferred extends Error {
  constructor(
    readonly until: Date,
    readonly stage: string,
  ) {
    super('deferred');
    this.name = 'JobDeferred';
  }
}

/** Take one job and run it. False when there was nothing to do. */
export async function runOne(
  db: Db,
  handlers: Record<string, JobHandler> = HANDLERS,
): Promise<boolean> {
  await failAbandoned(db);
  // A reading's article text is kept no longer than an hour after it was read.
  await scrubReadings(db);
  const job = await claimNextJob(db);
  if (!job) return false;
  const handler = handlers[job.kind];
  try {
    if (!handler)
      throw new JobFailure({
        status: 500,
        message: 'Unknown kind of work.',
        extra: { code: 'JOB_FAILED' },
      });
    await finishJob(db, job.id, await handler(db, job));
  } catch (error) {
    if (error instanceof JobDeferred) {
      await deferJob(db, job.id, error.until, error.stage);
      return true;
    }
    await failJob(
      db,
      job.id,
      error instanceof JobFailure
        ? error.error
        : {
            status: 503,
            message: 'The work could not be finished. Please try again.',
            extra: { code: 'JOB_FAILED' },
          },
    );
    if (!(error instanceof JobFailure))
      console.error('BiasLens job failed', job.kind, error instanceof Error ? error.name : '');
  }
  return true;
}

// On globalThis, so a module evaluated twice (development reloads) still starts one worker.
const state = globalThis as unknown as { biaslensWorker?: boolean };

/**
 * Start `concurrency` loops that each take a job, run it, and look again; idle
 * loops look every `idleMs`. Safe to call twice: the second call does nothing.
 */
export function startWorker(db: Db, options: { concurrency?: number; idleMs?: number } = {}): void {
  if (state.biaslensWorker) return;
  state.biaslensWorker = true;
  const idleMs = options.idleMs ?? 1_000;
  const loop = async () => {
    for (;;) {
      let worked = false;
      try {
        worked = await runOne(db);
      } catch (error) {
        console.error('BiasLens worker', error instanceof Error ? error.name : '');
      }
      if (!worked) await new Promise((resolve) => setTimeout(resolve, idleMs));
    }
  };
  for (let index = 0; index < (options.concurrency ?? 2); index++) void loop();
}

/** Start the worker in this process unless it runs or is switched off (`BIASLENS_WORKER=0`). */
export function ensureWorker(db: Db): void {
  if (process.env.BIASLENS_WORKER === '0' || !process.env.DATABASE_URL) return;
  startWorker(db);
}
