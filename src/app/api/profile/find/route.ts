import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';
import { inArray } from 'drizzle-orm';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { isOutputLanguage } from '@/lib/config/languages';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { profiles } from '@/lib/db/schema';
import { findProfiles, offer } from '@/lib/entities/find';
import { ensureProfile, QID } from '@/lib/entities/store';
import { getEntities } from '@/lib/entities/wikidata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Each search asks Wikidata twice; a person looking for someone needs a few dozen an hour.
const limiter = slidingWindow({ limit: 40, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/** GET /api/profile/find?name=…&lang=…: who on the public record has this name. */
export async function GET(request: Request) {
  const limit = limiter.check('find:' + clientIp(request.headers));
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many searches this hour. Try again later.', 429, headers);
  const params = new URL(request.url).searchParams;
  const name = params.get('name')?.trim().replace(/\s+/g, ' ') ?? '';
  const language = params.get('lang') ?? 'en';
  if (name.length < 2 || name.length > 120)
    return fail('Type a name of 2 to 120 characters.', 400, headers);
  if (!isOutputLanguage(language)) return fail('Unknown language.', 400, headers);

  const result = await findProfiles(name, language);
  if (result.status === 'lookup_failed') {
    return fail(
      'The public record (Wikidata) could not be reached just now. Please try again in a minute.',
      503,
      headers,
    );
  }
  // Which of them already have a page here.
  const existing = new Set<string>();
  if (process.env.DATABASE_URL && result.found.length) {
    const rows = await db
      .select({ qid: profiles.qid })
      .from(profiles)
      .where(
        inArray(
          profiles.qid,
          result.found.map((item) => item.qid),
        ),
      )
      .catch(() => []);
    for (const row of rows) existing.add(row.qid);
  }
  return Response.json(
    {
      ok: true,
      found: result.found.map((item) => ({ ...item, exists: existing.has(item.qid) })),
      notOffered: result.notOffered,
    },
    { headers },
  );
}

/** POST /api/profile/find {qid}: open the page of a match the reader picked, making it if needed. */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request from another site.', 403);
  const limit = limiter.check('open:' + clientIp(request.headers));
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many requests this hour. Try again later.', 429, headers);
  if (!process.env.DATABASE_URL)
    return fail('Profiles are not available on this server.', 503, headers);
  let body: { qid?: unknown };
  try {
    body = (await readBoundedJson(request, 2_000)) as { qid?: unknown };
  } catch (error) {
    return fail(
      error instanceof BodyTooLarge ? 'Request too large.' : 'Not valid JSON.',
      400,
      headers,
    );
  }
  const qid = typeof body.qid === 'string' ? body.qid : '';
  if (!QID.test(qid)) return fail('Unknown item.', 400, headers);
  // The rule is checked again here: a page is made only for what the search could offer.
  const [entity] = await getEntities([qid], 'en').catch(() => []);
  if (!entity) return fail('The public record could not be read. Please try again.', 503, headers);
  const checked = offer(entity, entity.label);
  if ('reason' in checked) {
    return fail(
      checked.reason === 'no_article'
        ? 'This entry has no Wikipedia article, so the public record does not show a public role. You can suggest the profile with sources instead.'
        : 'Only people, media outlets, organisations and countries have profiles.',
      422,
      headers,
    );
  }
  await ensureProfile(db, {
    qid,
    kind: checked.kind,
    label: checked.label,
    description: checked.description,
  });
  return Response.json({ ok: true, path: `${ROUTES.who}/${qid}` }, { headers });
}
