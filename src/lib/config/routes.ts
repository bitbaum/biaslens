/** Product paths and canonical development surfaces. Hosting identifiers stay stable. */
export const ROUTES = {
  home: '/',
  write: '/write',
  articles: '/articles',
  who: '/who',
  workspace: '/workspace',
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

export const PROJECT_LINKS = {
  repository: 'https://github.com/bitbaum/biaslens',
  profile: 'https://loki.orangecat.ch/fleet/biaslens',
  changes: 'https://github.com/bitbaum/biaslens/pulls?q=is%3Apr+is%3Amerged',
  challenge: 'https://github.com/bitbaum/biaslens/issues/new?template=methodology-challenge.yml',
} as const;
