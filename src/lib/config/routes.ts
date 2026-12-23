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
  vision: '/vision',
  status: '/status',
  open: '/open',
  blog: '/blog',
  arena: '/debates',
} as const;

/**
 * Public addresses. The repository is public (checked 23 Dec 2026): /open
 * links to the code and to the pull requests. A challenge still goes by mail
 * to the contact address, and the record of changes is the public changelog.
 */
export const PROJECT_LINKS = {
  profile: 'https://loki.orangecat.ch/fleet/biaslens',
  repo: 'https://github.com/bitbaum/biaslens',
  changes: '/changelog',
  changesRepo: 'https://github.com/bitbaum/biaslens/pulls?q=is%3Apr',
  challenge: `mailto:${BRAND.contact}?subject=${encodeURIComponent(`${BRAND.name}: a challenge to the method`)}`,
} as const;
