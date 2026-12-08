/**
 * Following a profile, and what that brings to the desk: new readings of the
 * articles by a followed person or outlet, new AI texts in their voice, and
 * their own answers. Follows belong to the account and are never shown to
 * anyone else, not even as a count.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, count, desc, eq, gte, inArray, isNull, or } from 'drizzle-orm';

import { isOutputLanguage, type OutputLanguage } from '@/lib/config/languages';
import { perspective, type PerspectiveId } from '@/lib/config/perspectives';
import { follows, profileLinks, profiles, rewrites, savedReports } from '@/lib/db/schema';
import { asProfileKind, type ProfileKind } from '@/lib/entities/profile';
import { isValidPlaceCode } from '@/lib/places/catalog';
import type { Db } from '@/lib/reports/store';

export const FOLLOW_KINDS = ['profile', 'place', 'topic', 'feed_lang', 'feed_url', 'lens'] as const;
export type FollowKind = (typeof FOLLOW_KINDS)[number];
/** Enough to follow a whole beat; too few to scrape with. */
export const MAX_FOLLOWS = 300;
/** The desk shows what came in this long ago at most. */
export const FEED_DAYS = 60;

export type FollowResult =
  { ok: true; following: boolean } | { ok: false; reason: 'no_profile' | 'limit' };

export async function setFollow(
  db: Db,
  input: { accountId: string; qid: string; follow: boolean },
): Promise<FollowResult> {
  const where = and(
    eq(follows.accountId, input.accountId),
    eq(follows.kind, 'profile'),
    eq(follows.target, input.qid),
  );
  if (!input.follow) {
    await db.delete(follows).where(where);
    return { ok: true, following: false };
  }
  const [profile] = await db
    .select({ qid: profiles.qid })
    .from(profiles)
    .where(eq(profiles.qid, input.qid))
    .limit(1);
  if (!profile) return { ok: false, reason: 'no_profile' };
  const [already] = await db.select({ id: follows.id }).from(follows).where(where).limit(1);
  if (already) return { ok: true, following: true };
  const [mine] = await db
    .select({ n: count() })
    .from(follows)
    .where(eq(follows.accountId, input.accountId));
  if ((mine?.n ?? 0) >= MAX_FOLLOWS) return { ok: false, reason: 'limit' };
  await db
    .insert(follows)
    .values({ id: createId(), accountId: input.accountId, kind: 'profile', target: input.qid })
    .onConflictDoNothing();
  return { ok: true, following: true };
}

export async function isFollowing(db: Db, accountId: string, qid: string): Promise<boolean> {
  const [row] = await db
    .select({ id: follows.id })
    .from(follows)
    .where(
      and(eq(follows.accountId, accountId), eq(follows.kind, 'profile'), eq(follows.target, qid)),
    )
    .limit(1);
  return !!row;
}

export interface Followed {
  qid: string;
  label: string;
  description: string | null;
  kind: ProfileKind;
}

export async function followedProfiles(db: Db, accountId: string): Promise<Followed[]> {
  const rows = await db
    .select({
      qid: profiles.qid,
      label: profiles.label,
      description: profiles.description,
      kind: profiles.kind,
    })
    .from(follows)
    .innerJoin(profiles, eq(profiles.qid, follows.target))
    .where(and(eq(follows.accountId, accountId), eq(follows.kind, 'profile')))
    .orderBy(profiles.label);
  return rows.map((row) => ({ ...row, kind: asProfileKind(row.kind) }));
}

export interface FeedItem {
  kind: 'reading' | 'simulation' | 'own';
  at: Date;
  qid: string;
  label: string;
  reportId: string;
  reportTitle: string;
  rewriteId: string | null;
  rewriteTitle: string | null;
  /** For a simulation that answers another text: it is part of an argument. */
  inReplyToId: string | null;
}

/**
 * What came in about the profiles an account follows, newest first. Only what
 * is public: listed readings, and texts that were not withdrawn.
 */
export async function feedFor(
  db: Db,
  accountId: string,
  options: { limit?: number; now?: Date } = {},
): Promise<FeedItem[]> {
  const followed = await db
    .select({ target: follows.target })
    .from(follows)
    .where(and(eq(follows.accountId, accountId), eq(follows.kind, 'profile')));
  if (!followed.length) return [];
  const since = new Date((options.now ?? new Date()).getTime() - FEED_DAYS * 24 * 60 * 60_000);
  const rows = await db
    .select({
      relation: profileLinks.relation,
      at: profileLinks.createdAt,
      qid: profileLinks.qid,
      label: profiles.label,
      reportId: savedReports.id,
      reportTitle: savedReports.title,
      visibility: savedReports.visibility,
      rewriteId: rewrites.id,
      rewriteTitle: rewrites.title,
      inReplyToId: rewrites.inReplyToId,
    })
    .from(profileLinks)
    .innerJoin(profiles, eq(profiles.qid, profileLinks.qid))
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .leftJoin(rewrites, eq(rewrites.id, profileLinks.rewriteId))
    .where(
      and(
        inArray(
          profileLinks.qid,
          followed.map((row) => row.target),
        ),
        gte(profileLinks.createdAt, since),
        or(
          and(
            inArray(profileLinks.relation, ['author', 'outlet']),
            eq(savedReports.visibility, 'public'),
          ),
          and(
            inArray(profileLinks.relation, ['simulated', 'answered']),
            isNull(rewrites.withdrawnAt),
            eq(rewrites.held, false),
          ),
        ),
      ),
    )
    .orderBy(desc(profileLinks.createdAt))
    .limit(options.limit ?? 40);
  return rows
    .filter((row) => row.relation === 'author' || row.relation === 'outlet' || row.rewriteId)
    .map((row) => ({
      kind:
        row.relation === 'answered'
          ? 'own'
          : row.relation === 'simulated'
            ? 'simulation'
            : 'reading',
      at: row.at,
      qid: row.qid,
      label: row.label,
      reportId: row.reportId,
      reportTitle: row.reportTitle,
      rewriteId: row.rewriteId,
      rewriteTitle: row.rewriteTitle,
      inReplyToId: row.inReplyToId,
    }));
}

export interface ReaderInterests {
  places: string[];
  topics: string[];
  languages: OutputLanguage[];
  feedUrls: string[];
  lens: PerspectiveId | 'neutral' | null;
}

const MAX_PLACES = 16;
const MAX_TOPICS = 24;
const MAX_LANGUAGES = 5;
const MAX_FEED_URLS = 12;

function asOutputLanguage(value: string): OutputLanguage | null {
  return isOutputLanguage(value) ? value : null;
}

function asLens(value: string): PerspectiveId | 'neutral' | null {
  if (value === 'neutral') return 'neutral';
  return perspective(value) ? (value as PerspectiveId) : null;
}

function cleanTopics(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw
      .replace(/[\x00-\x1f\x7f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (clean.length < 2 || clean.length > 48) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= MAX_TOPICS) break;
  }
  return out;
}

function cleanFeedUrls(items: string[]): string[] | null {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    const clean = raw.trim();
    if (!clean) continue;
    if (clean.length > 300) return null;
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      const href = parsed.toString();
      if (!seen.has(href)) {
        seen.add(href);
        out.push(href);
      }
    } catch {
      return null;
    }
    if (out.length >= MAX_FEED_URLS) break;
  }
  return out;
}

/** Read a signed-in reader's stored interest preferences (places, topics, languages, feeds, lens). */
export async function readerInterests(db: Db, accountId: string): Promise<ReaderInterests> {
  const rows = await db
    .select({ kind: follows.kind, target: follows.target })
    .from(follows)
    .where(
      and(
        eq(follows.accountId, accountId),
        inArray(follows.kind, ['place', 'topic', 'feed_lang', 'feed_url', 'lens']),
      ),
    )
    .orderBy(follows.target);
  const places: string[] = [];
  const topics: string[] = [];
  const languages: OutputLanguage[] = [];
  const feedUrls: string[] = [];
  let lens: PerspectiveId | 'neutral' | null = null;
  for (const row of rows) {
    if (row.kind === 'place' && isValidPlaceCode(row.target)) places.push(row.target.toUpperCase());
    else if (row.kind === 'topic') topics.push(row.target);
    else if (row.kind === 'feed_lang') {
      const lang = asOutputLanguage(row.target);
      if (lang) languages.push(lang);
    } else if (row.kind === 'feed_url') feedUrls.push(row.target);
    else if (row.kind === 'lens' && !lens) lens = asLens(row.target);
  }
  return { places, topics, languages, feedUrls, lens };
}

export type ReaderInterestsResult =
  { ok: true; interests: ReaderInterests } | { ok: false; reason: 'invalid' | 'limit' };

/** Replace one or more reader interest facets in `follows` without a schema migration. */
export async function setReaderInterests(
  db: Db,
  accountId: string,
  input: Partial<ReaderInterests>,
): Promise<ReaderInterestsResult> {
  const updates: Array<{ kind: Exclude<FollowKind, 'profile'>; targets: string[] }> = [];
  if (input.places !== undefined) {
    const clean = [
      ...new Set(input.places.map((p) => p.trim().toUpperCase()).filter(isValidPlaceCode)),
    ].slice(0, MAX_PLACES);
    updates.push({ kind: 'place', targets: clean });
  }
  if (input.topics !== undefined) {
    updates.push({ kind: 'topic', targets: cleanTopics(input.topics) });
  }
  if (input.languages !== undefined) {
    const clean = [
      ...new Set(
        input.languages.map((l) => asOutputLanguage(l)).filter(Boolean) as OutputLanguage[],
      ),
    ].slice(0, MAX_LANGUAGES);
    updates.push({ kind: 'feed_lang', targets: clean });
  }
  if (input.feedUrls !== undefined) {
    const clean = cleanFeedUrls(input.feedUrls);
    if (!clean) return { ok: false, reason: 'invalid' };
    updates.push({ kind: 'feed_url', targets: clean });
  }
  if (input.lens !== undefined) {
    if (input.lens === null) {
      updates.push({ kind: 'lens', targets: [] });
    } else {
      const valid = asLens(input.lens);
      if (!valid) return { ok: false, reason: 'invalid' };
      updates.push({ kind: 'lens', targets: [valid] });
    }
  }
  if (!updates.length) return { ok: true, interests: await readerInterests(db, accountId) };

  const kinds = updates.map((u) => u.kind);
  const adding = updates.reduce((sum, u) => sum + u.targets.length, 0);
  const existingOther = await db
    .select({ n: count() })
    .from(follows)
    .where(and(eq(follows.accountId, accountId), notInKinds(kinds)));
  if ((existingOther[0]?.n ?? 0) + adding > MAX_FOLLOWS) {
    return { ok: false, reason: 'limit' };
  }

  await db
    .delete(follows)
    .where(and(eq(follows.accountId, accountId), inArray(follows.kind, kinds)));
  const rows = updates.flatMap((u) =>
    u.targets.map((target) => ({
      id: createId(),
      accountId,
      kind: u.kind,
      target,
    })),
  );
  if (rows.length) await db.insert(follows).values(rows).onConflictDoNothing();
  return { ok: true, interests: await readerInterests(db, accountId) };
}

function notInKinds(kinds: FollowKind[]) {
  const keep = FOLLOW_KINDS.filter((k) => !kinds.includes(k));
  return inArray(follows.kind, keep);
}
