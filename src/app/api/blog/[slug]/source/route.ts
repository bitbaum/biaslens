import { serializeArticleSource, frontmatterFromMeta } from '@/lib/articlekit';
import { featureEnabled } from '@/lib/config/features';
import { getPublishedPost } from '@/lib/content/blog';

/**
 * GET /api/blog/<slug>/source — a journal post as the shared markdown file.
 * FEATURE_ARTICLE_IMPORT: 404 while the flag is off.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!featureEnabled('articleImport')) return new Response('Not found.', { status: 404 });
  const { slug } = await params;
  const post = getPublishedPost(slug);
  if (!post) return new Response('Not found.', { status: 404 });
  const { frontmatter } = frontmatterFromMeta(post.meta, post.title);
  const source = serializeArticleSource({
    frontmatter: {
      ...frontmatter,
      title: post.title,
      date: post.date || frontmatter.date,
      summary: post.summary,
      author: post.author,
      tags: post.tags,
      published: true,
    },
    body: post.body,
  });
  return new Response(source, {
    headers: {
      'content-type': 'text/markdown; charset=utf-8',
      'access-control-allow-origin': '*',
      'cache-control': 'public, max-age=60',
    },
  });
}
