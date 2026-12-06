import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';
import { after } from 'next/server';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { analysisDeps, describeFailure, readingChain } from '@/lib/analysis/execute';
import { analyzeArticle, type AnalysisDeps, type Stage } from '@/lib/analysis/run';
import { parseAnalyzeInput, type AnalyzeInput } from '@/lib/analysis/input';
import { db } from '@/lib/db/client';
import { checkAllowance, requesterKey } from '@/lib/jobs/allowance';
import { enqueueJob } from '@/lib/jobs/store';
import { ensureWorker } from '@/lib/jobs/worker';

export const runtime = 'nodejs';
export const maxDuration = 150;
export const dynamic = 'force-dynamic';

const MAX_BODY_BYTES = 120_000;
// A burst guard per account (or address); the day's allowance is counted from Job.
const REQUESTS_PER_HOUR = 8;
const limiter = slidingWindow({ limit: REQUESTS_PER_HOUR, windowMs: 60 * 60_000 });

// `code` (with its params) is what the page words in the reader's language;
// `message` is the English fallback for scripts and unknown codes.
const errorBody = (code: string, message: string, params?: Record<string, unknown>) => ({
  ok: false as const,
  error: { ...params, code, message },
});

/**
 * Public beta analysis route. Each request is checked and capped before any
 * external fetch or model spend. With a database the reading is queued as a
 * job (202 `{ job }`; the page follows `GET /api/jobs/<id>`, which reports the
 * stage); without one it runs in the request as before.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) {
    return Response.json(errorBody('ORIGIN_DENIED', 'Request origin is not allowed.'), {
      status: 403,
    });
  }
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return Response.json(errorBody('BAD_MEDIA_TYPE', 'Send application/json.'), { status: 415 });
  }

  const user = process.env.DATABASE_URL
    ? ((await getSession().catch(() => null))?.user ?? null)
    : null;
  const address = clientIp(request.headers);
  const limit = limiter.check('analyze:' + (user ? 'account:' + user.id : address));
  const headers = toHeaders(limit);
  if (!limit.allowed) {
    return Response.json(
      errorBody('RATE_LIMITED', 'Analysis limit reached for this hour. Try again later.'),
      { status: 429, headers },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = await readBoundedJson(request, MAX_BODY_BYTES);
  } catch (error) {
    const large = error instanceof BodyTooLarge;
    return Response.json(
      errorBody(
        large ? 'BODY_TOO_LARGE' : 'INVALID_JSON',
        large ? 'Request body is too large.' : 'Request body must be JSON.',
      ),
      { status: large ? 413 : 400, headers },
    );
  }

  const input = parseAnalyzeInput(parsedBody);
  if (!input.ok) {
    return Response.json(errorBody('INVALID_INPUT', input.error), { status: 400, headers });
  }

  if (readingChain().length === 0) {
    return Response.json(
      errorBody('NOT_CONFIGURED', 'Analysis is not configured on this server yet.'),
      { status: 503, headers },
    );
  }

  if (process.env.DATABASE_URL) {
    // The day's allowance, per account or address, counted from the Job table.
    const requester = requesterKey({ accountId: user?.id ?? null, address });
    const allowance = await checkAllowance(db, requester, new Date(), 'analyze');
    if (!allowance.allowed) {
      const hours = Math.ceil(allowance.retryAfterSeconds / 3600);
      return Response.json(
        errorBody(
          'ALLOWANCE',
          allowance.signedIn
            ? `You have used today’s allowance of readings. It opens again in about ${hours} hour${hours === 1 ? '' : 's'}.`
            : `This address has used today’s allowance of readings. Sign in for your own, or try again in about ${hours} hour${hours === 1 ? '' : 's'}.`,
          { hours, signedIn: allowance.signedIn },
        ),
        {
          status: 429,
          headers: {
            ...Object.fromEntries(new Headers(headers)),
            'retry-after': String(allowance.retryAfterSeconds),
          },
        },
      );
    }
    // The text goes into the job only until it is read; then it is cleared.
    const job = await enqueueJob(db, { kind: 'analyze', requester, input: { input: input.data } });
    ensureWorker(db);
    return Response.json({ ok: true, job: { id: job, state: 'queued' } }, { status: 202, headers });
  }

  const modelSignal = AbortSignal.any([request.signal, AbortSignal.timeout(140_000)]);
  const deps = (onStage?: (stage: Stage) => void): AnalysisDeps =>
    analysisDeps(null, { signal: modelSignal, onStage, later: (work) => after(work) });

  // A client that asks for NDJSON gets progress events while the two model
  // passes run (they take 20–90 s). Everyone else gets one JSON response.
  if (request.headers.get('accept')?.includes('application/x-ndjson')) {
    return streamAnalysis(input.data, deps, request.signal, headers);
  }
  try {
    const result = await analyzeArticle(input.data, deps());
    return Response.json({ ok: true, result }, { status: 200, headers });
  } catch (error) {
    const failure = describeFailure(error, request.signal.aborted);
    return Response.json(errorBody(failure.code, failure.message, failure.params), {
      status: failure.status,
      headers,
    });
  }
}

function streamAnalysis(
  input: AnalyzeInput,
  deps: (onStage: (stage: Stage) => void) => AnalysisDeps,
  signal: AbortSignal,
  headers: HeadersInit,
) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: unknown) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
        } catch {
          // The reader went away; the analysis is abandoned with it.
        }
      };
      try {
        const result = await analyzeArticle(
          input,
          deps((stage) => send({ type: 'stage', stage })),
        );
        send({ type: 'result', result });
      } catch (error) {
        const failure = describeFailure(error, signal.aborted);
        send({
          type: 'error',
          status: failure.status,
          error: errorBody(failure.code, failure.message, failure.params).error,
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by a cancelled reader.
        }
      }
    },
  });
  return new Response(stream, {
    status: 200,
    headers: {
      ...Object.fromEntries(new Headers(headers)),
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  });
}
