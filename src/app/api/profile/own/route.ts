import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { createSelfProfile } from '@/lib/entities/own';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 10, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/** POST /api/profile/own {name, about, links[]}: the signed-in account's own profile, held by it at once. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request from another site.', 403);
  if (!process.env.DATABASE_URL) return fail('Profiles are not available on this server.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to make your profile.', 401);
  const limit = limiter.check('own:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many tries this hour. Try again later.', 429, headers);
  let body: { name?: unknown; about?: unknown; links?: unknown };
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
  const links = Array.isArray(body.links)
    ? body.links.filter((link): link is string => typeof link === 'string')
    : [];
  if (name.length < 2 || name.length > 120)
    return fail('Give the name you are known by (2 to 120 characters).', 400, headers);
  if (about.length > 300)
    return fail('Keep the line about you under 300 characters.', 400, headers);
  if (links.some((link) => link.trim() && !/^https?:\/\/\S+$/i.test(link.trim())))
    return fail('Each link must be a full web address (https://…).', 400, headers);
  const made = await createSelfProfile(db, { accountId: user.id, name, about, links });
  return Response.json(
    { ok: true, path: `${ROUTES.who}/${made.qid}`, existed: made.existed },
    { headers },
  );
}
