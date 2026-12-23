/**
 * Written articles. Every function takes the database so the same code runs
 * against Postgres in production and PGlite in tests. Reads of published
 * articles are public; drafts are the author's alone; every write checks the
 * author id the session supplied.
 */
import { and, asc, desc, eq, isNotNull } from 'drizzle-orm';

import { user as users } from '@bitbaum/accountkit/auth/schema';
import { parseActions, type ArticleAction } from '@/lib/actions/model';
import type { CrosspostTarget } from '@/lib/articlekit';
import { writtenArticles } from '@/lib/db/schema';
import { newPublicId, type Db } from '@/lib/reports/store';

import { excerptOf, type WritingInput, type WritingStatus } from './input';

export interface WrittenArticle {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  excerpt: string;
  status: WritingStatus;
  respondToId: string | null;
  sourceUrl: string | null;
  sourceTitle: string | null;
  reportId: string | null;
  /** The author's chosen endings (FEATURE_ARTICLE_ACTIONS), validated on the way in. */
  actions: ArticleAction[] | null;
  seriesSlug: string | null;
  seriesTitle: string | null;
  seriesOrder: number | null;
  canonicalUrl: string | null;
  crosspost: CrosspostTarget[] | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
}

/** A list entry: everything but the body. */
export type WrittenArticleSummary = Omit<WrittenArticle, 'body' | 'actions'>;

const columns = {
  id: writtenArticles.id,
  authorId: writtenArticles.authorId,
  authorName: users.name,
  title: writtenArticles.title,
  excerpt: writtenArticles.excerpt,
  status: writtenArticles.status,
  respondToId: writtenArticles.respondToId,
  sourceUrl: writtenArticles.sourceUrl,
  sourceTitle: writtenArticles.sourceTitle,
  reportId: writtenArticles.reportId,
  seriesSlug: writtenArticles.seriesSlug,
  seriesTitle: writtenArticles.seriesTitle,
  seriesOrder: writtenArticles.seriesOrder,
  canonicalUrl: writtenArticles.canonicalUrl,
  crosspost: writtenArticles.crosspost,
  createdAt: writtenArticles.createdAt,
  updatedAt: writtenArticles.updatedAt,
  publishedAt: writtenArticles.publishedAt,
};

export interface SourceFields {
  seriesSlug: string | null;
  seriesTitle: string | null;
  seriesOrder: number | null;
  canonicalUrl: string | null;
  crosspost: CrosspostTarget[] | null;
}

const storedCrosspost = (value: unknown): CrosspostTarget[] | null => {
  if (!Array.isArray(value) || value.length === 0) return null;
  const targets: CrosspostTarget[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const site = (item as { site?: unknown }).site;
    const url = (item as { url?: unknown }).url;
    if (site !== 'orangecat' && site !== 'biaslens') continue;
    targets.push({ site, url: typeof url === 'string' ? url : null });
  }
  return targets.length ? targets : null;
};

type Joined = Omit<WrittenArticleSummary, 'status' | 'authorName' | 'crosspost'> & {
  status: string;
  authorName: string | null;
  crosspost: unknown;
};

/** Stored endings read back through the same check that let them in. */
const storedActions = (value: unknown): ArticleAction[] | null => {
  const parsed = parseActions(value);
  return parsed.ok && parsed.actions.length ? parsed.actions : null;
};

const summarise = (row: Joined): WrittenArticleSummary => ({
  ...row,
  authorName: row.authorName?.trim() || 'A reader',
  status: row.status as WritingStatus,
  crosspost: storedCrosspost(row.crosspost),
});

export async function createWrittenArticle(
  db: Db,
  authorId: string,
  input: WritingInput,
): Promise<{ id: string }> {
  const id = newPublicId();
  const now = new Date();
  await db.insert(writtenArticles).values({
    id,
    authorId,
    title: input.title,
    body: input.body,
    excerpt: excerptOf(input.body),
    status: input.status,
    respondToId: input.respondToId,
    sourceUrl: input.sourceUrl,
    sourceTitle: input.sourceTitle,
    actions: input.actions?.length ? input.actions : null,
    createdAt: now,
    updatedAt: now,
    publishedAt: input.status === 'published' ? now : null,
    seriesSlug: input.seriesSlug ?? null,
    seriesTitle: input.seriesTitle ?? null,
    seriesOrder: input.seriesOrder ?? null,
    canonicalUrl: input.canonicalUrl ?? null,
    crosspost: input.crosspost?.length ? input.crosspost : null,
  });
  return { id };
}

/** Store series, canonical and cross-post fields from a shared source file. */
export async function setWrittenArticleSource(
  db: Db,
  id: string,
  authorId: string,
  source: SourceFields,
): Promise<void> {
  await db
    .update(writtenArticles)
    .set({
      seriesSlug: source.seriesSlug,
      seriesTitle: source.seriesTitle,
      seriesOrder: source.seriesOrder,
      canonicalUrl: source.canonicalUrl,
      crosspost: source.crosspost?.length ? source.crosspost : null,
    })
    .where(and(eq(writtenArticles.id, id), eq(writtenArticles.authorId, authorId)));
}

/** The article with its body, or null. A draft is returned only to its author. */
export async function getWrittenArticle(
  db: Db,
  id: string,
  viewerId: string | null = null,
): Promise<WrittenArticle | null> {
  const [row] = await db
    .select({
      ...columns,
      body: writtenArticles.body,
      actions: writtenArticles.actions,
    })
    .from(writtenArticles)
    .leftJoin(users, eq(users.id, writtenArticles.authorId))
    .where(eq(writtenArticles.id, id))
    .limit(1);
  if (!row) return null;
  if (row.status !== 'published' && row.authorId !== viewerId) return null;
  return {
    ...summarise(row),
    body: row.body,
    actions: storedActions(row.actions),
  };
}

export type UpdateOutcome = { ok: true } | { ok: false; reason: 'not_found' | 'forbidden' };

export async function updateWrittenArticle(
  db: Db,
  id: string,
  authorId: string,
  input: WritingInput,
): Promise<UpdateOutcome> {
  const [row] = await db
    .select({ authorId: writtenArticles.authorId, publishedAt: writtenArticles.publishedAt })
    .from(writtenArticles)
    .where(eq(writtenArticles.id, id))
    .limit(1);
  if (!row) return { ok: false, reason: 'not_found' };
  if (row.authorId !== authorId) return { ok: false, reason: 'forbidden' };
  const now = new Date();
  await db
    .update(writtenArticles)
    .set({
      title: input.title,
      body: input.body,
      excerpt: excerptOf(input.body),
      status: input.status,
      sourceUrl: input.sourceUrl,
      sourceTitle: input.sourceTitle,
      ...(input.actions ? { actions: input.actions.length ? input.actions : null } : {}),
      updatedAt: now,
      // The first publication keeps its date through later edits.
      publishedAt: input.status === 'published' ? (row.publishedAt ?? now) : row.publishedAt,
    })
    .where(eq(writtenArticles.id, id));
  return { ok: true };
}

export async function deleteWrittenArticle(
  db: Db,
  id: string,
  authorId: string,
): Promise<UpdateOutcome> {
  const deleted = await db
    .delete(writtenArticles)
    .where(and(eq(writtenArticles.id, id), eq(writtenArticles.authorId, authorId)))
    .returning({ id: writtenArticles.id });
  if (deleted.length) return { ok: true };
  const [row] = await db
    .select({ id: writtenArticles.id })
    .from(writtenArticles)
    .where(eq(writtenArticles.id, id))
    .limit(1);
  return { ok: false, reason: row ? 'forbidden' : 'not_found' };
}

/** Record the examination of this text; only the author's examination counts. */
export async function setWrittenArticleReport(
  db: Db,
  id: string,
  authorId: string,
  reportId: string,
): Promise<void> {
  await db
    .update(writtenArticles)
    .set({ reportId })
    .where(and(eq(writtenArticles.id, id), eq(writtenArticles.authorId, authorId)));
}

/** Published articles that belong to a series, for `/series/<slug>`. */
export async function listPublishedSeriesArticles(
  db: Db,
  limit = 200,
): Promise<WrittenArticleSummary[]> {
  const rows = await db
    .select(columns)
    .from(writtenArticles)
    .leftJoin(users, eq(users.id, writtenArticles.authorId))
    .where(and(eq(writtenArticles.status, 'published'), isNotNull(writtenArticles.seriesSlug)))
    .orderBy(asc(writtenArticles.seriesOrder), desc(writtenArticles.publishedAt))
    .limit(limit);
  return rows.map(summarise);
}

/** Published articles, newest first. */
export async function listPublishedArticles(db: Db, limit = 50): Promise<WrittenArticleSummary[]> {
  const rows = await db
    .select(columns)
    .from(writtenArticles)
    .leftJoin(users, eq(users.id, writtenArticles.authorId))
    .where(eq(writtenArticles.status, 'published'))
    .orderBy(desc(writtenArticles.publishedAt))
    .limit(limit);
  return rows.map(summarise);
}

/** Everything one person wrote, drafts included, newest change first. */
export async function listArticlesByAuthor(
  db: Db,
  authorId: string,
  limit = 100,
): Promise<WrittenArticleSummary[]> {
  const rows = await db
    .select(columns)
    .from(writtenArticles)
    .leftJoin(users, eq(users.id, writtenArticles.authorId))
    .where(eq(writtenArticles.authorId, authorId))
    .orderBy(desc(writtenArticles.updatedAt))
    .limit(limit);
  return rows.map(summarise);
}

/** Published responses to one article, oldest first (a conversation reads down). */
export async function listResponses(
  db: Db,
  id: string,
  limit = 100,
): Promise<WrittenArticleSummary[]> {
  const rows = await db
    .select(columns)
    .from(writtenArticles)
    .leftJoin(users, eq(users.id, writtenArticles.authorId))
    .where(and(eq(writtenArticles.respondToId, id), eq(writtenArticles.status, 'published')))
    .orderBy(writtenArticles.publishedAt)
    .limit(limit);
  return rows.map(summarise);
}
