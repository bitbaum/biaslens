/**
 * Author profiles in the database. Every function takes the database so the
 * same code runs against Postgres in production and PGlite in tests. Reads
 * are public (a profile shows only what its writer chose to show); a write
 * changes only the profile of the account the session supplied.
 */
import { and, count, desc, eq, inArray, min, ne } from 'drizzle-orm';

import { authorProfiles, writtenArticles } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';
import { readingMinutes } from '@/lib/writing/input';

import {
  normaliseHandle,
  type AuthorLink,
  type AuthorProfile,
  type AuthorProfileInput,
} from './profile';

type Row = typeof authorProfiles.$inferSelect;

const toProfile = (row: Row): AuthorProfile => ({
  accountId: row.accountId,
  handle: row.handle,
  displayName: row.displayName,
  bio: row.bio,
  portrait: row.portrait,
  links: Array.isArray(row.links) ? (row.links as AuthorLink[]) : [],
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export async function getAuthorByHandle(db: Db, handle: string): Promise<AuthorProfile | null> {
  const [row] = await db
    .select()
    .from(authorProfiles)
    .where(eq(authorProfiles.handle, normaliseHandle(handle)))
    .limit(1);
  return row ? toProfile(row) : null;
}

export async function getAuthorByAccount(db: Db, accountId: string): Promise<AuthorProfile | null> {
  const [row] = await db
    .select()
    .from(authorProfiles)
    .where(eq(authorProfiles.accountId, accountId))
    .limit(1);
  return row ? toProfile(row) : null;
}

/** Whether another account holds the handle already. */
export async function handleTaken(db: Db, handle: string, accountId: string): Promise<boolean> {
  const [row] = await db
    .select({ accountId: authorProfiles.accountId })
    .from(authorProfiles)
    .where(
      and(
        eq(authorProfiles.handle, normaliseHandle(handle)),
        ne(authorProfiles.accountId, accountId),
      ),
    )
    .limit(1);
  return !!row;
}

const isUniqueViolation = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === '23505' || e?.cause?.code === '23505';
};

export type SaveOutcome = { ok: true; profile: AuthorProfile } | { ok: false; reason: 'taken' };

/**
 * Make or change the account's own profile. The input is already checked
 * (`parseProfileInput`); a handle another account holds is refused, also
 * when two accounts race for it (the unique index decides).
 */
export async function saveAuthorProfile(
  db: Db,
  accountId: string,
  input: AuthorProfileInput,
): Promise<SaveOutcome> {
  const handle = normaliseHandle(input.handle);
  if (await handleTaken(db, handle, accountId)) return { ok: false, reason: 'taken' };
  const now = new Date();
  const values = {
    handle,
    displayName: input.displayName,
    bio: input.bio,
    portrait: input.portrait,
    links: input.links,
    updatedAt: now,
  };
  try {
    const [row] = await db
      .insert(authorProfiles)
      .values({ accountId, ...values, createdAt: now })
      .onConflictDoUpdate({ target: authorProfiles.accountId, set: values })
      .returning();
    return { ok: true, profile: toProfile(row) };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: 'taken' };
    throw error;
  }
}

/** A piece on the author's page: what a list shows, the reading time and the lead picture. */
export interface AuthorArticle {
  id: string;
  title: string;
  excerpt: string;
  publishedAt: Date;
  readingMinutes: number;
  respondToId: string | null;
  sourceTitle: string | null;
  image: { url: string; alt: string } | null;
}

/** The first picture in a body (`![alt](url)`), as the piece's lead image. */
export function leadImage(body: string): { url: string; alt: string } | null {
  const match = body.match(/!\[([^\]]*)\]\(\s*(\/media\/[^\s)]+|https:\/\/[^\s)]+)\s*\)/);
  return match ? { url: match[2], alt: match[1].trim() } : null;
}

/** The author's published pieces, newest first. Drafts never appear here, not even to the author. */
export async function listAuthorArticles(
  db: Db,
  accountId: string,
  limit = 100,
): Promise<AuthorArticle[]> {
  const rows = await db
    .select({
      id: writtenArticles.id,
      title: writtenArticles.title,
      excerpt: writtenArticles.excerpt,
      body: writtenArticles.body,
      publishedAt: writtenArticles.publishedAt,
      respondToId: writtenArticles.respondToId,
      sourceTitle: writtenArticles.sourceTitle,
    })
    .from(writtenArticles)
    .where(and(eq(writtenArticles.authorId, accountId), eq(writtenArticles.status, 'published')))
    .orderBy(desc(writtenArticles.publishedAt))
    .limit(limit);
  return rows.map(({ body, publishedAt, ...row }) => ({
    ...row,
    publishedAt: publishedAt ?? new Date(0),
    readingMinutes: readingMinutes(body),
    image: leadImage(body),
  }));
}

/** How many pieces the author has published, and when the first one appeared. */
export async function authorRecord(
  db: Db,
  accountId: string,
): Promise<{ pieces: number; since: Date | null }> {
  const [row] = await db
    .select({ pieces: count(), since: min(writtenArticles.publishedAt) })
    .from(writtenArticles)
    .where(and(eq(writtenArticles.authorId, accountId), eq(writtenArticles.status, 'published')));
  return { pieces: Number(row?.pieces ?? 0), since: row?.since ?? null };
}

/** For bylines: the profile name and handle of each account that has a profile. */
export async function bylinesFor(
  db: Db,
  accountIds: string[],
): Promise<Map<string, { handle: string; displayName: string }>> {
  const ids = [...new Set(accountIds)].filter(Boolean);
  if (!ids.length) return new Map();
  const rows = await db
    .select({
      accountId: authorProfiles.accountId,
      handle: authorProfiles.handle,
      displayName: authorProfiles.displayName,
    })
    .from(authorProfiles)
    .where(inArray(authorProfiles.accountId, ids));
  return new Map(rows.map(({ accountId, ...byline }) => [accountId, byline]));
}
