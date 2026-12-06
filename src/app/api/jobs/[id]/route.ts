import { db } from '@/lib/db/client';
import { aheadOf, getJob, scrubReadings } from '@/lib/jobs/store';
import { ensureWorker } from '@/lib/jobs/worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/jobs/<id> — where a piece of queued work stands. The id is
 * unguessable and only given to whoever asked; what a job produces is public
 * anyway (a labelled text on a profile), its input is never returned.
 *   queued  { ahead }   running   done { result }   failed { error }
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!process.env.DATABASE_URL)
    return Response.json(
      { ok: false, error: { code: 'NOT_CONFIGURED', message: 'Not available.' } },
      { status: 503 },
    );
  // A page that follows a job keeps the worker running, also after a restart.
  ensureWorker(db);
  const job = await getJob(db, (await params).id);
  if (!job)
    return Response.json(
      { ok: false, error: { code: 'UNKNOWN_JOB', message: 'Unknown job.' } },
      { status: 404 },
    );
  const headers = { 'cache-control': 'no-store' };
  if (job.state === 'done') {
    // A reading's text goes once the page that asked has it: the report is saved, the article is not.
    if (job.kind === 'analyze') await scrubReadings(db, { id: job.id });
    return Response.json({ ok: true, state: 'done', ...(job.result as object) }, { headers });
  }
  if (job.state === 'failed') {
    const error = (job.error ?? {
      status: 503,
      message: 'The work could not be finished.',
      extra: { code: 'JOB_FAILED' },
    }) as {
      status: number;
      message: string;
      extra?: Record<string, unknown>;
    };
    return Response.json(
      {
        ok: false,
        state: 'failed',
        status: error.status,
        // A job failed before failures carried a code is still a failed job.
        error: { code: 'JOB_FAILED', message: error.message, ...error.extra },
      },
      { headers },
    );
  }
  return Response.json(
    {
      ok: true,
      state: job.state,
      stage: job.stage,
      ahead: job.state === 'queued' ? await aheadOf(db, job) : 0,
    },
    { headers },
  );
}
