import { BRAND } from './brand';

/** Product paths and canonical development surfaces. Hosting identifiers stay stable. */
export const ROUTES = {
  home: '/',
  write: '/write',
  /** Behind FEATURE_FIRST_PERSON (src/lib/config/features.ts): 404 while it is off. */
  whatHappened: '/write/what-happened',
  articles: '/articles',
  /** Behind FEATURE_AUTHOR_PROFILE: `/author/<handle>`, 404 while it is off. */
  author: '/author',
  who: '/who',
  tools: '/tools',
  explore: '/explore',
  investigations: '/investigations',
  investigationDemo: '/investigations/demo',
  desk: '/desk',
  settings: '/settings',
  analyze: '/analyze',
  account: '/account',
  methodology: '/methodology',
  whitepaper: '/whitepaper',
  development: '/development',
  roadmap: '/roadmap',
  changelog: '/changelog',
  blog: '/blog',
  arena: '/debates',
} as const;

/**
 * Public addresses only. The repository is private: GitHub answers 404 to a
 * signed-out visitor (checked 6 Dec 2026), so no page links to it; a
 * challenge goes by mail to the contact address, and the record of changes is
 * the public changelog. `links.test.ts` keeps it that way.
 */
export const PROJECT_LINKS = {
  profile: 'https://loki.orangecat.ch/fleet/biaslens',
  changes: '/changelog',
  challenge: `mailto:${BRAND.contact}?subject=${encodeURIComponent(`${BRAND.name}: a challenge to the method`)}`,
} as const;
