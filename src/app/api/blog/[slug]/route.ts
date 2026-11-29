import { sharedArticle } from '@bitbaum/bip-kit';

import { publicOrigin } from '@/lib/config/origin';
import { getPublishedPost, listPublishedPosts } from '@/lib/content/blog';

/**
 * GET /api/blog/<slug>: one journal post as bip-kit's cross-post JSON, the
 * shape OrangeCat's article composer imports. Whoever opens the composer link
 * posts it on their own wall; nothing is posted from here.
 */
export function generateStaticParams() {
  return listPublishedPosts().map(({ slug }) => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) return Response.json({ error: 'No such post' }, { status: 404 });
  const origin = await publicOrigin();
  return Response.json(sharedArticle(post, `${origin}/blog/${slug}`), {
    headers: { 'access-control-allow-origin': '*' },
  });
}
