import { PUBLIC_ID } from './public-id';
/**
 * Saved reports and replies. Every function takes the database as an argument
 * so the same code runs against Postgres in production and PGlite in tests.
 *
 * What is stored: the report (claims, voices, located passages, judgements),
 * never the full article text. A public page may quote a passage; it must not
 * republish an article. The examined text is re-read from its source whenever
 * a reader needs it, and its SHA-256 proves it is the same text.
 */
import { randomBytes } from 'node:crypto';

import { and, eq, sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';

import { cleanByline } from '@/lib/analysis/byline';
import type { ArticleAnalysisResult, ReportResult } from '@/lib/analysis/run';
import * as schema from '@/lib/db/schema';
import { replies, rewrites, savedReports, writtenArticles } from '@/lib/db/schema';
import type { RewriteForm, RewriteLength, Voice } from '@/lib/config/rewrite-modes';
import type { RewriteResult } from '@/lib/rewrite/run';
import { isOutputLanguage } from '@/lib/config/languages';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const VISIBILITIES = ['public', 'unlisted'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A short, unguessable public id (10 characters, ~57 bits). */
export function newPublicId(length = 10): string {
  const bytes = randomBytes(length * 2);
  let id = '';
  for (const byte of bytes) {
    // Rejection sampling keeps the alphabet uniform.
    if (byte >= 256 - (256 % ALPHABET.length)) continue;
    id += ALPHABET[byte % ALPHABET.length];
    if (id.length === length) break;
  }
  return id.length === length ? id : newPublicId(length);
}

export { PUBLIC_ID } from './public-id';

export interface SavedReport {
  id: string;
  createdAt: Date;
  result: ReportResult;
}

function toSaved(row: typeof savedReports.$inferSelect): SavedReport {
  const result = row.result as ReportResult;
  // Readings stored before the byline was cleaned may say "unknown" for a missing part.
  const report = result.report?.byline
    ? { ...result.report, byline: cleanByline(result.report.byline) }
    : result.report;
  return { id: row.id, createdAt: row.createdAt, result: { ...result, report } };
}

export async function findCachedReport(
  db: Db,
  key: { textSha256: string; promptVersion: string; language: string },
): Promise<SavedReport | null> {
  const [row] = await db
    .select()
    .from(savedReports)
    .where(
      and(
        eq(savedReports.textSha256, key.textSha256),
        eq(savedReports.promptVersion, key.promptVersion),
        eq(savedReports.language, key.language),
      ),
    )
    .limit(1);
  return row ? toSaved(row) : null;
}

export async function saveReport(db: Db, result: ArticleAnalysisResult): Promise<string> {
  const stored: ReportResult = { ...result, sourceText: null };
  const visibility: Visibility = result.origin.kind === 'user-pasted-text' ? 'unlisted' : 'public';
  const id = newPublicId();
  const inserted = await db
    .insert(savedReports)
    .values({
      id,
      textSha256: result.origin.textSha256,
      promptVersion: result.run.promptVersion,
      language: result.language,
      url: result.origin.url,
      title: result.report.title,
      visibility,
      result: stored,
    })
    .onConflictDoNothing()
    .returning({ id: savedReports.id });
  if (inserted[0]) return inserted[0].id;
  // Another request saved the same text first: its link is the link.
  const existing = await findCachedReport(db, {
    textSha256: result.origin.textSha256,
    promptVersion: result.run.promptVersion,
    language: result.language,
  });
  if (!existing) throw new Error('Report could not be saved.');
  return existing.id;
}

export async function getReport(db: Db, id: string): Promise<SavedReport | null> {
  if (!PUBLIC_ID.test(id)) return null;
  const [row] = await db.select().from(savedReports).where(eq(savedReports.id, id)).limit(1);
  if (!row || !isOutputLanguage((row.result as ReportResult).language)) return null;
  return toSaved(row);
}

/**
 * Whether this account made the reading: its own examination produced it (the
 * analyze job it asked for saved it, not a cached copy). A reading has no
 * owner column; the job that wrote it is the record of who asked.
 *
 * A done job's result has one of three shapes:
 *   { result: { saved: { id, cached } } }  until the page that asked has it
 *   { savedId, cached }                     once its text is scrubbed
 *   { savedId }                             scrubbed before the flag was kept
 * The last says nothing about who made the reading, so there the first job
 * that led to it counts: that one wrote it, every later one was served a copy.
 */
export async function madeReport(db: Db, id: string, accountId: string): Promise<boolean> {
  if (!PUBLIC_ID.test(id)) return false;
  const result = await db.execute(sql`
    select 1 as made
    from "Job" j
    where j."kind" = 'analyze'
      and j."state" = 'done'
      and j."requester" = ${'account:' + accountId}
      and (
        (j."result" -> 'result' -> 'saved' ->> 'id' = ${id}
          and j."result" -> 'result' -> 'saved' ->> 'cached' = 'false')
        or (j."result" ->> 'savedId' = ${id} and j."result" ->> 'cached' = 'false')
        or (j."result" ->> 'savedId' = ${id}
          and (j."result" -> 'cached') is null
          and not exists (
            select 1
            from "Job" earlier
            where earlier."kind" = 'analyze'
              and earlier."state" = 'done'
              and earlier."id" <> j."id"
              and (earlier."result" ->> 'savedId' = ${id}
                or earlier."result" -> 'result' -> 'saved' ->> 'id' = ${id})
              and (earlier."createdAt", earlier."id") < (j."createdAt", j."id")
          ))
      )
    limit 1
  `);
  return (result as unknown as { rows: unknown[] }).rows.length > 0;
}

/**
 * Delete a reading, for the account that made it only. Its replies, rewrites
 * and profile links go with it (cascade); a written article that pointed at it
 * forgets it.
 */
export async function deleteReport(
  db: Db,
  id: string,
  accountId: string,
): Promise<{ ok: true } | { ok: false; reason: 'not_found' | 'forbidden' }> {
  if (!(await getReport(db, id))) return { ok: false, reason: 'not_found' };
  if (!(await madeReport(db, id, accountId))) return { ok: false, reason: 'forbidden' };
  await db.update(writtenArticles).set({ reportId: null }).where(eq(writtenArticles.reportId, id));
  await db.delete(savedReports).where(eq(savedReports.id, id));
  return { ok: true };
}

// ————— Replies —————

export interface ReplyInput {
  reportId: string;
  parentReplyId: string | null;
  occasion: string;
  length: string;
  blocks: string[];
  senderName: string | null;
  note: string | null;
  rewriteId?: string | null;
}

export interface SavedReply extends ReplyInput {
  id: string;
  createdAt: Date;
}

export async function createReply(db: Db, input: ReplyInput): Promise<string> {
  const id = newPublicId();
  await db.insert(replies).values({ id, ...input });
  return id;
}

export async function getReply(
  db: Db,
  id: string,
): Promise<{ reply: SavedReply; report: SavedReport; rewrite: SavedRewrite | null } | null> {
  if (!PUBLIC_ID.test(id)) return null;
  const [row] = await db
    .select({ reply: replies, report: savedReports })
    .from(replies)
    .innerJoin(savedReports, eq(replies.reportId, savedReports.id))
    .where(eq(replies.id, id))
    .limit(1);
  if (!row) return null;
  const rewrite = row.reply.rewriteId ? await getRewrite(db, row.reply.rewriteId) : null;
  return {
    reply: { ...row.reply, blocks: row.reply.blocks as string[] },
    report: toSaved(row.report),
    rewrite: rewrite && rewrite.reportId === row.report.id ? rewrite : null,
  };
}

// ————— Rewrites —————

export interface SavedRewrite extends RewriteResult {
  id: string;
  reportId: string;
  form: RewriteForm;
  voice: Voice;
  length: RewriteLength;
  createdAt: Date;
  /** Taken down: never answered or listed. */
  withdrawnAt?: Date | null;
  inReplyToId?: string | null;
}

export async function saveRewrite(
  db: Db,
  input: {
    reportId: string;
    form: RewriteForm;
    voice: Voice;
    length: RewriteLength;
    revisesId?: string | null;
    /** The simulation this one answers. */
    inReplyToId?: string | null;
    /** A draft only the profile's holder sees until they approve it. */
    held?: boolean;
    authorId?: string | null;
    /** The verified claim of the profile's holder, when the holder changed this text. */
    claimId?: string | null;
  },
  result: RewriteResult,
): Promise<string> {
  const id = newPublicId();
  await db.insert(rewrites).values({
    id,
    reportId: input.reportId,
    form: input.form,
    voice: input.voice,
    length: input.length,
    title: result.title,
    text: result.text,
    label: result.label,
    simulated: result.simulated,
    factDiff: result.factDiff,
    evidence: result.evidence,
    voiceNotes: result.voiceNotes,
    revisesId: input.revisesId ?? null,
    inReplyToId: input.inReplyToId ?? null,
    held: input.held ?? false,
    authorId: input.authorId ?? null,
    claimId: input.claimId ?? null,
    modelId: result.modelId,
    promptVersion: result.promptVersion,
  });
  return id;
}

export async function getRewrite(db: Db, id: string): Promise<SavedRewrite | null> {
  if (!PUBLIC_ID.test(id)) return null;
  const [row] = await db.select().from(rewrites).where(eq(rewrites.id, id)).limit(1);
  if (!row) return null;
  return {
    ...row,
    form: row.form as RewriteForm,
    voice: row.voice as Voice,
    length: row.length as RewriteLength,
    factDiff: row.factDiff as RewriteResult['factDiff'],
    evidence: (row.evidence ?? null) as RewriteResult['evidence'],
    voiceNotes: (row.voiceNotes ?? null) as RewriteResult['voiceNotes'],
  };
}

export interface AccountReading {
  id: string;
  title: string;
  url: string | null;
  at: Date;
}

/**
 * The readings an account asked for, newest first: every done examination
 * job it requested, made fresh or served from the cache, once per reading.
 * Read-only; the job keeps the saved id in either of its two shapes.
 */
export async function readingsOfAccount(
  db: Db,
  accountId: string,
  limit = 6,
): Promise<AccountReading[]> {
  const result = await db.execute(sql`
    select r."id", r."title", r."url", max(j."createdAt") as "at"
    from "Job" j
    join "SavedReport" r
      on r."id" = coalesce(j."result" -> 'result' -> 'saved' ->> 'id', j."result" ->> 'savedId')
    where j."kind" = 'analyze'
      and j."state" = 'done'
      and j."requester" = ${'account:' + accountId}
    group by r."id", r."title", r."url"
    order by max(j."createdAt") desc
    limit ${limit}
  `);
  return (
    result as unknown as {
      rows: { id: string; title: string; url: string | null; at: string | Date }[];
    }
  ).rows.map((row) => ({ id: row.id, title: row.title, url: row.url, at: new Date(row.at) }));
}
