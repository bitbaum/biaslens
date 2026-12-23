/**
 * Shared article source: the markdown file BiasLens and OrangeCat both read.
 *
 * `@bitbaum/articlekit` is not published yet (looked up 2026-12-23: absent from
 * bitbaum/kits `packages/`, from npm, and from OrangeCat). These types are the
 * contract this app implements until that package lands. Swap:
 * `src/lib/articlekit/index.ts`.
 */

/** Sites a source file may name in `crosspost`. */
export const CROSSPOST_SITES = ['orangecat', 'biaslens'] as const;
export type CrosspostSite = (typeof CROSSPOST_SITES)[number];

/** One named destination, optionally with the URL of the copy already published there. */
export interface CrosspostTarget {
  site: CrosspostSite;
  url: string | null;
}

/**
 * Frontmatter both products read. Unknown keys are kept on `extra` and ignored.
 *
 * `topic` is an alias of `series` when `series` is absent. `series_order` is
 * the 1-based place in that series; `order` is accepted as the same field.
 */
export interface ArticleFrontmatter {
  title: string;
  date: string | null;
  summary: string | null;
  author: string | null;
  tags: string[];
  series: string | null;
  seriesTitle: string | null;
  seriesOrder: number | null;
  canonicalUrl: string | null;
  crosspost: CrosspostTarget[];
  published: boolean;
  extra: Record<string, string | string[]>;
}

/** A parsed source file: frontmatter plus the markdown body (no frontmatter). */
export interface ParsedArticleSource {
  frontmatter: ArticleFrontmatter;
  body: string;
}

export type ParseArticleResult =
  { ok: true; article: ParsedArticleSource } | { ok: false; problems: string[] };
