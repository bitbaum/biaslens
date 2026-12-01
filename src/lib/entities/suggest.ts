/**
 * Suggesting a profile that the public record (Wikidata with a Wikipedia
 * article) does not have. A suggestion is stored, never published by itself.
 * Each source is opened by the server; it counts only if it answers and names
 * the person. Social profiles do not count: they show that an account exists,
 * not that a person has a public role.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, count, eq, gte } from 'drizzle-orm';

import { readSource, type SourceResult } from '@/lib/analysis/source';
import { profileSuggestions } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { normalizeName } from './wikidata';

export const SUGGESTION_STATES = ['received', 'published', 'declined'] as const;
export type SuggestionState = (typeof SUGGESTION_STATES)[number];

/** Suggestions per account per day: enough for real use, too few for a campaign against someone. */
export const SUGGESTIONS_PER_DAY = 5;
export const MAX_SOURCES = 3;

const SOCIAL =
  /(^|\.)(x\.com|twitter\.com|facebook\.com|instagram\.com|tiktok\.com|linkedin\.com|threads\.net|bsky\.app|youtube\.com|t\.me)$/i;

export interface CheckedSource {
  url: string;
  title: string | null;
  namesPerson: boolean;
  /** Why it does not count, when it does not. */
  problem: 'unreadable' | 'social' | 'does_not_name' | null;
  readAt: string;
}

export type Read = (url: string) => Promise<SourceResult>;

/** Letters only, accents dropped, everything else a space: "Dräger's" → "drager s". */
const words = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z]+/g, ' ')
    .trim();

/** Does the text name the person? Every part of the name, in order, as whole words. */
export function namesPerson(text: string, name: string): boolean {
  const wanted = words(name);
  if (wanted.length < 3 || !wanted.includes(' ')) return false;
  return ` ${words(text)} `.includes(` ${wanted} `);
}

export async function checkSource(url: string, name: string, read: Read): Promise<CheckedSource> {
  const readAt = new Date().toISOString();
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {
    return { url, title: null, namesPerson: false, problem: 'unreadable', readAt };
  }
  if (SOCIAL.test(host)) return { url, title: null, namesPerson: false, problem: 'social', readAt };
  const page = await read(url).catch(() => null);
  if (!page?.ok) return { url, title: null, namesPerson: false, problem: 'unreadable', readAt };
  const names = namesPerson(`${page.title ?? ''} ${page.text}`, name);
  return {
    url: page.url,
    title: page.title,
    namesPerson: names,
    problem: names ? null : 'does_not_name',
    readAt,
  };
}

export type SuggestResult =
  | { ok: true; id: string; sources: CheckedSource[]; updated: boolean }
  | { ok: false; reason: 'limit' | 'no_source'; sources: CheckedSource[] };

export async function suggestProfile(
  db: Db,
  input: { accountId: string; name: string; about: string; urls: string[] },
  read: Read = (url) => readSource(url, 200_000),
  now = new Date(),
): Promise<SuggestResult> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  const urls = [...new Set(input.urls.map((url) => url.trim()).filter(Boolean))].slice(
    0,
    MAX_SOURCES,
  );
  // The same person suggested again by the same account updates the first suggestion.
  const mine = await db
    .select({ id: profileSuggestions.id, name: profileSuggestions.name })
    .from(profileSuggestions)
    .where(eq(profileSuggestions.accountId, input.accountId));
  const earlier = mine.find((row) => normalizeName(row.name) === normalizeName(name));
  if (!earlier) {
    const [today] = await db
      .select({ n: count() })
      .from(profileSuggestions)
      .where(
        and(
          eq(profileSuggestions.accountId, input.accountId),
          gte(profileSuggestions.createdAt, new Date(now.getTime() - 24 * 60 * 60_000)),
        ),
      );
    if ((today?.n ?? 0) >= SUGGESTIONS_PER_DAY) return { ok: false, reason: 'limit', sources: [] };
  }
  const sources = await Promise.all(urls.map((url) => checkSource(url, name, read)));
  if (!sources.some((source) => source.namesPerson)) {
    return { ok: false, reason: 'no_source', sources };
  }
  const values = { name, about: input.about.trim(), sources, updatedAt: now };
  if (earlier) {
    await db.update(profileSuggestions).set(values).where(eq(profileSuggestions.id, earlier.id));
    return { ok: true, id: earlier.id, sources, updated: true };
  }
  const id = createId();
  await db.insert(profileSuggestions).values({
    id,
    accountId: input.accountId,
    state: 'received',
    createdAt: now,
    ...values,
  });
  return { ok: true, id, sources, updated: false };
}

/** What an account suggested, for its own view. */
export async function suggestionsOf(db: Db, accountId: string) {
  return db
    .select({
      id: profileSuggestions.id,
      name: profileSuggestions.name,
      state: profileSuggestions.state,
      createdAt: profileSuggestions.createdAt,
    })
    .from(profileSuggestions)
    .where(eq(profileSuggestions.accountId, accountId));
}
