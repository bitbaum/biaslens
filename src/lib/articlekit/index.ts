/**
 * Local adapter for `@bitbaum/articlekit`.
 *
 * SWAP POINT (2026-12-23): `@bitbaum/articlekit` is not in bitbaum/kits and is
 * not on npm. When Dev OrangeCat publishes it, replace this file with:
 *
 *     export * from '@bitbaum/articlekit';
 *
 * and add the package to `package.json`. Call sites import from
 * `@/lib/articlekit` only, so that replacement is the one-line swap.
 */
export {
  CROSSPOST_SITES,
  type ArticleFrontmatter,
  type CrosspostSite,
  type CrosspostTarget,
  type ParseArticleResult,
  type ParsedArticleSource,
} from './types';
export {
  HOOD_FENCE_LANGS,
  hoodBlocks,
  hoodFenceLang,
  hoodTitle,
  isHoodBlock,
  parseArticleBody,
  splitDetailsFolds,
  toArticleSegments,
  type ArticleSegment,
} from './folds';
export {
  canonicalHttpsUrl,
  crosspostedOnOrangeCat,
  frontmatterFromMeta,
  orangeCatUrl,
  parseArticleSource,
  serializeArticleSource,
} from './parse';
