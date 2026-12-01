import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { db } from '@/lib/db/client';
import { PROFILE_ID } from '@/lib/entities/store';
import { MAX_FOLLOWS, setFollow } from '@/lib/follows/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 120, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/** POST /api/follow {qid, follow}: follow or stop following a profile. Signed in. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request from another site.', 403);
  if (!process.env.DATABASE_URL) return fail('Following is not available on this server.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to follow.', 401);
  const limit = limiter.check('follow:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many changes this hour. Try again later.', 429, headers);
  let body: { qid?: unknown; follow?: unknown };
  try {
    body = (await readBoundedJson(request, 1_000)) as typeof body;
  } catch (error) {
    return fail(
      error instanceof BodyTooLarge ? 'Request too large.' : 'Not valid JSON.',
      400,
      headers,
    );
  }
  if (
    typeof body.qid !== 'string' ||
    !PROFILE_ID.test(body.qid) ||
    typeof body.follow !== 'boolean'
  )
    return fail('Say which profile, and whether to follow it.', 400, headers);
  const result = await setFollow(db, { accountId: user.id, qid: body.qid, follow: body.follow });
  if (!result.ok)
    return fail(
      result.reason === 'limit'
        ? `You follow ${MAX_FOLLOWS} profiles, the most there can be. Stop following one first.`
        : 'There is no profile with that id.',
      result.reason === 'limit' ? 429 : 404,
      headers,
    );
  return Response.json({ ok: true, following: result.following }, { headers });
}
