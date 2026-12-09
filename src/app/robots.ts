import type { MetadataRoute } from 'next';

import { BRAND } from '@/lib/config/brand';

/**
 * What search engines may read. Saved readings, replies, profiles and
 * simulations stay out: they name real people next to AI text, or quote
 * articles, and each page says `noindex` itself as well.
 *
 * Twitterbot does not index pages for search; it only fetches OpenGraph /
 * Twitter card images (`opengraph-image`) when a user shares a link on X.
 */
export default function robots(): MetadataRoute.Robots {
  if (!BRAND.siteOrigin) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/r/', '/a/', '/who/', '/desk', '/settings', '/account'],
      },
      {
        userAgent: 'Twitterbot',
        allow: ['/', '/r/', '/a/', '/who/'],
        disallow: ['/api/', '/desk', '/settings', '/account'],
      },
    ],
    sitemap: BRAND.siteOrigin + '/sitemap.xml',
  };
}
