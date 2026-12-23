import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { requireUser } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { db } from '@/lib/db/client';
import { importArticleSource } from '@/lib/writing/import-source';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 20, windowMs: 60 * 60_000 });
const fail = (message: string, status: number, headers?: HeadersInit, problems?: string[]) =>
  Response.json({ ok: false, error: { message, problems } }, { status, headers });

/**
 * POST /api/articles/import — take the same markdown source file OrangeCat
 * reads, and store it as a written article. FEATURE_ARTICLE_IMPORT: 404 while
 * the flag is off, so nothing is published from this path in production.
 */
export async function POST(request: Request) {
  if (!featureEnabled('articleImport')) return fail('Not found.', 404);
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  if (!process.env.DATABASE_URL) return fail('Writing is not available on this server yet.', 503);
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const limit = limiter.check('article-import:' + (auth.user.id || clientIp(request.headers)));
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Import limit reached for this hour.', 429, headers);

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? '';
  let raw = '';
  try {
    if (contentType.startsWith('application/json')) {
      const body = await readBoundedJson(request, 200_000);
      raw =
        body &&
        typeof body === 'object' &&
        typeof (body as { source?: unknown }).source === 'string'
          ? (body as { source: string }).source
          : '';
    } else if (contentType.startsWith('text/markdown') || contentType.startsWith('text/plain')) {
      raw = await request.text();
      if (raw.length > 200_000) return fail('The article is too large to send.', 413, headers);
    } else {
      return fail('Send application/json with { source } or text/markdown.', 415, headers);
    }
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('The article is too large to send.', 413, headers)
      : fail('The source file could not be read.', 400, headers);
  }

  const result = await importArticleSource(db, auth.user.id, raw);
  if (!result.ok) return fail('The source file is not ready.', 400, headers, result.problems);
  return Response.json(
    { ok: true, id: result.id, published: result.published },
    { status: 201, headers },
  );
}
