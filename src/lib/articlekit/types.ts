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
 * Real source files use `byline`, `topic_tags`, and a display `series` name
 * (`Open Builder Stack`). `author` / `tags` remain accepted aliases.
 */
export interface ArticleFrontmatter {
  title: string;
  date: string | null;
  summary: string | null;
  /** From `byline`, else `author`. */
  author: string | null;
  /** From `topic_tags`, else `tags`. */
  tags: string[];
  /** URL slug derived from `series`. */
  series: string | null;
  /** Display name of the series, as written. */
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
