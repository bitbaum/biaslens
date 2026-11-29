import type { MetadataRoute } from 'next';

import { BRAND } from '@/lib/config/brand';

/**
 * What search engines may read. Saved readings, replies, profiles and
 * simulations stay out: they name real people next to AI text, or quote
 * articles, and each page says `noindex` itself as well.
 */
export default function robots(): MetadataRoute.Robots {
  if (!BRAND.siteOrigin) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/api/', '/r/', '/a/', '/who/', '/desk', '/settings', '/account', '/workspace'],
      },
    ],
    sitemap: BRAND.siteOrigin + '/sitemap.xml',
  };
}
