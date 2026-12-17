import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { sessionFor } from '@/lib/auth';
import { isOwnerEmail, parseProfileInput } from '@/lib/authors/profile';
import { getAuthorByAccount, saveAuthorProfile } from '@/lib/authors/store';
import { featureEnabled } from '@/lib/config/features';
import { db } from '@/lib/db/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 30, windowMs: 60 * 60_000 });
const notFound = () => new Response(null, { status: 404 });
const fail = (code: string, status: number, headers?: HeadersInit, extra: object = {}) =>
  Response.json({ ok: false, error: { code, ...extra } }, { status, headers });

/** The signed-in account, and whether it is the owner's (verified contact address). */
async function signedIn(request: Request) {
  const session = await sessionFor(request.headers).catch(() => null);
  if (!session) return null;
  const { id, email, emailVerified } = session.user;
  return { id, owner: emailVerified && isOwnerEmail(email) };
}

/**
 * GET /api/author: the signed-in account's own author profile, or null.
 * Behind FEATURE_AUTHOR_PROFILE; 404 while it is off.
 */
export async function GET(request: Request) {
  if (!featureEnabled('authorProfile')) return notFound();
  const account = await signedIn(request);
  if (!account) return fail('sign_in', 401);
  const profile = await getAuthorByAccount(db, account.id);
  return Response.json(
    { ok: true, profile, owner: account.owner },
    { headers: { 'cache-control': 'no-store' } },
  );
}

/**
 * POST /api/author { handle, displayName, bio, portrait, links }: make or
 * change the signed-in account's own profile. 422 names each field's
 * problem; 409 when another writer holds the handle. Behind
 * FEATURE_AUTHOR_PROFILE; 404 while it is off.
 */
export async function POST(request: Request) {
  if (!featureEnabled('authorProfile')) return notFound();
  if (!originAllowed(request)) return fail('origin', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    return fail('content_type', 415);
  const account = await signedIn(request);
  if (!account) return fail('sign_in', 401);
  const limit = limiter.check('author-profile:' + account.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('rate_limited', 429, headers);
  let body: unknown;
  try {
    body = await readBoundedJson(request, 16_000);
  } catch (error) {
    return fail(error instanceof BodyTooLarge ? 'too_large' : 'bad_json', 400, headers);
  }
  const parsed = parseProfileInput(body, account.owner);
  if (!parsed.ok) return fail('invalid', 422, headers, { problems: parsed.problems });
  const saved = await saveAuthorProfile(db, account.id, parsed.value);
  if (!saved.ok)
    return fail('invalid', 409, headers, { problems: [{ field: 'handle', problem: 'taken' }] });
  return Response.json({ ok: true, profile: saved.profile }, { headers });
}
