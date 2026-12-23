/**
 * Feature flags: work that is built and tested but not yet shown to anyone.
 *
 * Read on the server, from the process environment, at request time. A flag
 * is on only when its variable is exactly `1`; anything else, or nothing,
 * is off. These are not `NEXT_PUBLIC_` variables, so the browser never sees
 * them: a page or route that belongs to a flag asks here and answers 404
 * (`notFound()`) when it is off, and a component is told by its server page
 * whether to show the entry point at all.
 *
 * Flags are off by default and are not set in any deployed environment:
 * switch one on locally (`.env.local`) until the owner decides otherwise.
 */

export const FEATURE_FLAGS = {
  /** B2: "Write about what happened to me", the guided first-person account in Write. */
  firstPerson: 'FEATURE_FIRST_PERSON',
  /** Author profiles: `/author/<handle>`, its editor, and bylines that link to it. */
  authorProfile: 'FEATURE_AUTHOR_PROFILE',
  /** The article's closing "what can I do now" actions, and the author's "End with" step. */
  articleActions: 'FEATURE_ARTICLE_ACTIONS',
  /** Extra AI lenses in the rewrite studio (`src/lib/config/lenses.ts`). */
  aiLenses: 'FEATURE_AI_LENSES',
  /**
   * Import or export a shared markdown source file (the same file OrangeCat
   * reads). Off: `/write/import`, `POST /api/articles/import` and the source
   * export routes answer 404, so this path publishes nothing in production.
   */
  articleImport: 'FEATURE_ARTICLE_IMPORT',
  // Next to join: sourceCards: 'FEATURE_SOURCE_CARDS', recordsRequest: 'FEATURE_RECORDS_REQUEST'.
} as const;

export type Feature = keyof typeof FEATURE_FLAGS;

type Env = Record<string, string | undefined>;

/** Whether one feature is on. Defaults to the live process environment. */
export function featureEnabled(feature: Feature, env: Env = process.env): boolean {
  return env[FEATURE_FLAGS[feature]]?.trim() === '1';
}

/** Every flag at once, for a server page that hands them to its client components. */
export function features(env: Env = process.env): Record<Feature, boolean> {
  return Object.fromEntries(
    (Object.keys(FEATURE_FLAGS) as Feature[]).map((feature) => [
      feature,
      featureEnabled(feature, env),
    ]),
  ) as Record<Feature, boolean>;
}
