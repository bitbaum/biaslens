import { validateFetchTarget } from '@bitbaum/ai-kit/web';
import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { isOutputLanguage, type OutputLanguage } from '@/lib/config/languages';
import type { PerspectiveId } from '@/lib/config/perspectives';
import { db } from '@/lib/db/client';
import { MAX_FOLLOWS, readerInterests, setReaderInterests } from '@/lib/follows/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 120, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    out.push(item);
  }
  return out;
}

/** GET /api/profile/interests: read the signed-in reader's feed and lens preferences. */
export async function GET() {
  if (!process.env.DATABASE_URL) return fail('Preferences are not available on this server.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to view preferences.', 401);
  return Response.json({ ok: true, interests: await readerInterests(db, user.id) });
}

/** POST /api/profile/interests: replace one or more reader preference facets. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request from another site.', 403);
  if (!process.env.DATABASE_URL) return fail('Preferences are not available on this server.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to save preferences.', 401);
  const limit = limiter.check('interests:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many changes this hour. Try again later.', 429, headers);

  let body: Record<string, unknown>;
  try {
    const parsed = await readBoundedJson(request, 8_000);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return fail('Expected a JSON object.', 400, headers);
    }
    body = parsed as Record<string, unknown>;
  } catch (error) {
    return fail(
      error instanceof BodyTooLarge ? 'Request too large.' : 'Not valid JSON.',
      400,
      headers,
    );
  }

  const patch: Parameters<typeof setReaderInterests>[2] = {};
  if (body.places !== undefined) {
    const places = stringList(body.places);
    if (!places) return fail('Invalid places list.', 400, headers);
    patch.places = places;
  }
  if (body.topics !== undefined) {
    const topics = stringList(body.topics);
    if (!topics) return fail('Invalid topics list.', 400, headers);
    patch.topics = topics;
  }
  if (body.languages !== undefined) {
    const raw = stringList(body.languages);
    if (!raw || raw.some((l) => !isOutputLanguage(l))) {
      return fail('Invalid languages list.', 400, headers);
    }
    patch.languages = raw as OutputLanguage[];
  }
  if (body.feedUrls !== undefined) {
    const raw = stringList(body.feedUrls);
    if (!raw || raw.length > 12) return fail('Invalid feed URL list.', 400, headers);
    const cleaned = [...new Set(raw.map((u) => u.trim()).filter(Boolean))];
    for (const url of cleaned) {
      const verdict = await validateFetchTarget(url).catch(() => ({ ok: false as const }));
      if (!verdict.ok) return fail('One of the feed URLs cannot be fetched safely.', 400, headers);
    }
    patch.feedUrls = cleaned;
  }
  if (body.lens !== undefined) {
    if (body.lens !== null && typeof body.lens !== 'string') {
      return fail('Invalid lens value.', 400, headers);
    }
    patch.lens =
      body.lens === null || body.lens === '' ? null : (body.lens as PerspectiveId | 'neutral');
  }

  const result = await setReaderInterests(db, user.id, patch);
  if (!result.ok) {
    return fail(
      result.reason === 'limit'
        ? `You can store up to ${MAX_FOLLOWS} followed items in total.`
        : 'One of the preference values was invalid.',
      result.reason === 'limit' ? 429 : 400,
      headers,
    );
  }
  return Response.json({ ok: true, interests: result.interests }, { headers });
}
