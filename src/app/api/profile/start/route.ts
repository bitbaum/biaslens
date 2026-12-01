import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { startReaderProfile, STARTS_PER_DAY } from '@/lib/entities/own';
import { MAX_SOURCES } from '@/lib/entities/suggest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Each start opens up to three pages.
const limiter = slidingWindow({ limit: 15, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit, extra?: object) =>
  Response.json({ ok: false, error: { message, ...extra } }, { status, headers });

/** POST /api/profile/start {name, about, urls[]}: a profile for a public person not on Wikidata. Signed in. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request from another site.', 403);
  if (!process.env.DATABASE_URL) return fail('Profiles are not available on this server.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to start a profile.', 401);
  const limit = limiter.check('start:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many tries this hour. Try again later.', 429, headers);
  let body: { name?: unknown; about?: unknown; urls?: unknown };
  try {
    body = (await readBoundedJson(request, 4_000)) as typeof body;
  } catch (error) {
    return fail(
      error instanceof BodyTooLarge ? 'Request too large.' : 'Not valid JSON.',
      400,
      headers,
    );
  }
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const about = typeof body.about === 'string' ? body.about.trim() : '';
  const urls = Array.isArray(body.urls)
    ? body.urls.filter(
        (url): url is string => typeof url === 'string' && /^https?:\/\//i.test(url.trim()),
      )
    : [];
  if (name.length < 3 || name.length > 120 || !name.includes(' '))
    return fail('Give the full name: first and last name.', 400, headers);
  if (about.length < 10 || about.length > 300)
    return fail('Say in one line (10 to 300 characters) what public role they have.', 400, headers);
  if (!urls.length || urls.length > MAX_SOURCES)
    return fail(`Give 1 to ${MAX_SOURCES} links to public sources that name them.`, 400, headers);
  const result = await startReaderProfile(db, { accountId: user.id, name, about, urls });
  if (!result.ok) {
    return fail(
      result.reason === 'limit'
        ? `You have started ${STARTS_PER_DAY} profiles today. Please come back tomorrow.`
        : 'None of the links could be used: each must open, must not be a social media profile, and must name the person in full.',
      result.reason === 'limit' ? 429 : 422,
      headers,
      { reason: result.reason, sources: result.sources },
    );
  }
  return Response.json(
    {
      ok: true,
      path: `${ROUTES.who}/${result.qid}`,
      existed: result.existed,
      sources: result.sources,
    },
    { headers },
  );
}
