import { featureEnabled } from '@/lib/config/features';
import { db } from '@/lib/db/client';
import { PUBLIC_ID } from '@/lib/reports/public-id';
import { sessionFor } from '@/lib/auth';
import { writtenArticleSource } from '@/lib/writing/import-source';
import { getWrittenArticle } from '@/lib/writing/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/writing/<id>/source — the article as the shared markdown file
 * OrangeCat can import. FEATURE_ARTICLE_IMPORT: 404 while the flag is off.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!featureEnabled('articleImport')) return new Response('Not found.', { status: 404 });
  const { id } = await params;
  if (!PUBLIC_ID.test(id) || !process.env.DATABASE_URL)
    return new Response('Not found.', { status: 404 });
  const session = await sessionFor(request.headers);
  const article = await getWrittenArticle(db, id, session?.user.id ?? null);
  if (!article) return new Response('Not found.', { status: 404 });
  return new Response(writtenArticleSource(article), {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': article.status === 'published' ? 'public, max-age=60' : 'private',
    },
  });
}
