/**
 * Following a profile, and what that brings to the desk: new readings of the
 * articles by a followed person or outlet, new AI texts in their voice, and
 * their own answers. Follows belong to the account and are never shown to
 * anyone else, not even as a count.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, count, desc, eq, gte, inArray, isNull, or } from 'drizzle-orm';

import { follows, profileLinks, profiles, rewrites, savedReports } from '@/lib/db/schema';
import { asProfileKind, type ProfileKind } from '@/lib/entities/profile';
import type { Db } from '@/lib/reports/store';

export const FOLLOW_KINDS = ['profile'] as const;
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
