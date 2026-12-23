import { cache } from 'react';

import { sharedArticle } from '@bitbaum/bip-kit';

import { getSession } from '@/lib/auth';
import { db } from '@/lib/db/client';

import { getWrittenArticle, listResponses } from './store';

/** Page-level loaders, memoised per request. Without a database there is nothing written. */
export const loadWrittenArticle = cache(async (id: string) => {
  if (!process.env.DATABASE_URL) return null;
  const session = await getSession();
  return getWrittenArticle(db, id, session?.user.id ?? null);
});

export const loadResponses = cache(async (id: string) =>
  process.env.DATABASE_URL ? listResponses(db, id) : [],
);

/** The public JSON another product (OrangeCat's composer) imports. */
export function articleExport(
  article: NonNullable<Awaited<ReturnType<typeof loadWrittenArticle>>>,
  origin: string | null,
) {
  const canonical = article.canonicalUrl ?? (origin ? `${origin}/articles/${article.id}` : null);
  const shared = sharedArticle(
    {
      title: article.title,
      body: article.body,
      excerpt: article.excerpt,
      author: article.authorName,
    },
    canonical ?? undefined,
  );
  return {
    id: article.id,
    title: shared.article.title,
    excerpt: shared.article.excerpt ?? article.excerpt,
    body: shared.article.body,
    author: shared.article.author ?? article.authorName,
    publishedAt: article.publishedAt?.toISOString() ?? null,
    canonical: shared.article.canonical ?? canonical,
    series: article.seriesSlug,
    seriesOrder: article.seriesOrder,
    crosspost: article.crosspost,
  };
}
