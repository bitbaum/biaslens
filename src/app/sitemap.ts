import type { MetadataRoute } from 'next';

import { BRAND } from '@/lib/config/brand';
import { db } from '@/lib/db/client';
import { listPublishedArticles } from '@/lib/writing/store';

export const dynamic = 'force-dynamic';

const PAGES = [
  '/',
  '/about',
  '/analyze',
  '/articles',
  '/investigations',
  '/methodology',
  '/whitepaper',
  '/numbers',
  '/models',
  '/blog',
  '/roadmap',
  '/changelog',
  '/vision',
  '/status',
  '/open',
  '/privacy',
  '/terms',
];

/** The public pages and the articles people published here. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = BRAND.siteOrigin;
  if (!origin) return [];
  const articles = process.env.DATABASE_URL ? await listPublishedArticles(db).catch(() => []) : [];
  return [
    ...PAGES.map((path) => ({ url: origin + path })),
    ...articles.map((article) => ({
      url: `${origin}/articles/${article.id}`,
      ...(article.publishedAt ? { lastModified: article.publishedAt } : {}),
    })),
  ];
}
