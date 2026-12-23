/**
 * Import a shared markdown source file as a written article.
 * FEATURE_ARTICLE_IMPORT gates the route; this function is the write itself.
 */
import {
  parseArticleSource,
  serializeArticleSource,
  type ParsedArticleSource,
} from '@/lib/articlekit';
import type { Db } from '@/lib/reports/store';

import { createWrittenArticle, setWrittenArticleSource } from './store';

export async function importArticleSource(
  db: Db,
  authorId: string,
  raw: string,
): Promise<{ ok: true; id: string; published: boolean } | { ok: false; problems: string[] }> {
  const parsed = parseArticleSource(raw);
  if (!parsed.ok) return parsed;
  return saveParsedArticle(db, authorId, parsed.article);
}

export async function saveParsedArticle(
  db: Db,
  authorId: string,
  article: ParsedArticleSource,
): Promise<{ ok: true; id: string; published: boolean }> {
  const published = article.frontmatter.published;
  const { id } = await createWrittenArticle(db, authorId, {
    title: article.frontmatter.title,
    body: article.body,
    status: published ? 'published' : 'draft',
    respondToId: null,
    sourceUrl: article.frontmatter.canonicalUrl,
    sourceTitle: article.frontmatter.title,
    seriesSlug: article.frontmatter.series,
    seriesTitle: article.frontmatter.seriesTitle,
    seriesOrder: article.frontmatter.seriesOrder,
    canonicalUrl: article.frontmatter.canonicalUrl,
    crosspost: article.frontmatter.crosspost,
  });
  await setWrittenArticleSource(db, id, authorId, {
    seriesSlug: article.frontmatter.series,
    seriesTitle: article.frontmatter.seriesTitle,
    seriesOrder: article.frontmatter.seriesOrder,
    canonicalUrl: article.frontmatter.canonicalUrl,
    crosspost: article.frontmatter.crosspost,
  });
  return { ok: true, id, published };
}

/** The same source file, for the other product to import. */
export function writtenArticleSource(article: {
  title: string;
  body: string;
  excerpt: string;
  authorName: string;
  publishedAt: Date | null;
  status: string;
  seriesSlug: string | null;
  seriesTitle: string | null;
  seriesOrder: number | null;
  canonicalUrl: string | null;
  crosspost: ParsedArticleSource['frontmatter']['crosspost'] | null;
}): string {
  return serializeArticleSource({
    frontmatter: {
      title: article.title,
      date: article.publishedAt ? article.publishedAt.toISOString().slice(0, 10) : null,
      summary: article.excerpt,
      author: article.authorName,
      tags: [],
      series: article.seriesSlug,
      seriesTitle: article.seriesTitle,
      seriesOrder: article.seriesOrder,
      canonicalUrl: article.canonicalUrl,
      crosspost: article.crosspost ?? [],
      published: article.status === 'published',
    },
    body: article.body,
  });
}
