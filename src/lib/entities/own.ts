/**
 * Profiles that do not start on Wikidata: the one an account makes for
 * itself (`self`), and one a reader starts for a public person who is not
 * there yet (`reader`). Both get a local id that can later be merged into a
 * Wikidata item without breaking a link. Plan:
 * docs/plans/2026-12-01-own-profiles.md.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, count, eq, gte, sql } from 'drizzle-orm';

import { readSource } from '@/lib/analysis/source';
import {
  follows,
  positions,
  profileAliases,
  profileClaims,
  profileLinks,
  profiles,
  rewrites,
} from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { LOCAL_ID, PROFILE_ID, QID } from './store';
import { checkSource, type CheckedSource, type Read } from './suggest';
import { normalizeName } from './wikidata';

/** A new local id: `L`, then cuid2's first twelve characters (it always starts with a letter). */
export function newLocalId(): string {
  let id = '';
  while (!LOCAL_ID.test(id)) id = 'L' + createId().slice(0, 12);
  return id;
}

/** Started profiles per account per day. */
export const STARTS_PER_DAY = 5;

export interface OwnLink {
  url: string;
  title: string | null;
}

/**
 * The profile an account makes for itself: the name it goes by, one line,
 * and its own links. The account holds it at once (claim method `account`).
 * One per account; asking again returns the first.
 */
export async function createSelfProfile(
  db: Db,
  input: { accountId: string; name: string; about: string; links: string[] },
): Promise<{ qid: string; existed: boolean }> {
  const [mine] = await db
    .select({ qid: profiles.qid })
    .from(profiles)
    .where(and(eq(profiles.createdBy, input.accountId), eq(profiles.origin, 'self')))
    .limit(1);
  if (mine) return { qid: mine.qid, existed: true };
  const qid = newLocalId();
  const now = new Date();
  const links: OwnLink[] = input.links
    .map((url) => url.trim())
    .filter((url) => /^https?:\/\//i.test(url))
    .slice(0, 5)
    .map((url) => ({ url, title: null }));
  await db.insert(profiles).values({
    qid,
    kind: 'person',
    label: input.name.trim().replace(/\s+/g, ' ').slice(0, 120),
    description: input.about.trim().slice(0, 300) || null,
    origin: 'self',
    createdBy: input.accountId,
    sources: links,
    fetchedAt: now,
  });
  await db.insert(profileClaims).values({
    id: createId(),
    qid,
    accountId: input.accountId,
    state: 'verified',
    method: 'account',
    code: createId(),
    verifiedAt: now,
    checkedAt: now,
  });
  return { qid, existed: false };
}

export type StartResult =
  | { ok: true; qid: string; existed: boolean; sources: CheckedSource[] }
  | { ok: false; reason: 'limit' | 'no_source'; sources: CheckedSource[] };

/**
 * A profile a reader starts for a public person who is not on Wikidata. Each
 * link is opened and must name the person in full; only those are kept, and
 * the page says only what they support. The same name started again leads to
 * the first profile.
 */
export async function startReaderProfile(
  db: Db,
  input: { accountId: string; name: string; about: string; urls: string[] },
  read: Read = (url) => readSource(url, 200_000),
  now = new Date(),
): Promise<StartResult> {
  const name = input.name.trim().replace(/\s+/g, ' ').slice(0, 120);
  const started = await db
    .select({ qid: profiles.qid, label: profiles.label })
    .from(profiles)
    .where(eq(profiles.origin, 'reader'));
  const earlier = started.find((row) => normalizeName(row.label) === normalizeName(name));
  if (earlier) return { ok: true, qid: earlier.qid, existed: true, sources: [] };
  const [today] = await db
    .select({ n: count() })
    .from(profiles)
    .where(
      and(
        eq(profiles.createdBy, input.accountId),
        eq(profiles.origin, 'reader'),
        gte(profiles.createdAt, new Date(now.getTime() - 24 * 60 * 60_000)),
      ),
    );
  if ((today?.n ?? 0) >= STARTS_PER_DAY) return { ok: false, reason: 'limit', sources: [] };
  const urls = [...new Set(input.urls.map((url) => url.trim()).filter(Boolean))].slice(0, 3);
  const sources = await Promise.all(urls.map((url) => checkSource(url, name, read)));
  const naming = sources.filter((source) => source.namesPerson);
  if (!naming.length) return { ok: false, reason: 'no_source', sources };
  const qid = newLocalId();
  await db.insert(profiles).values({
    qid,
    kind: 'person',
    label: name,
    description: input.about.trim().slice(0, 300) || null,
    origin: 'reader',
    createdBy: input.accountId,
    sources: naming.map((source) => ({
      url: source.url,
      title: source.title,
      readAt: source.readAt,
    })),
    fetchedAt: now,
    createdAt: now,
  });
  return { ok: true, qid, existed: false, sources };
}

/**
 * A local profile turns out to have a Wikidata item: it becomes that item's
 * profile. Links, claims and positions follow (their foreign keys cascade on
 * update); follows and the voices stored on texts are moved here. When the
 * item already has a profile, the local one's ties move to it and the local
 * row goes. The old id stays as an alias, so links to it still work.
 */
export async function mergeProfile(db: Db, fromId: string, qid: string): Promise<void> {
  if (!LOCAL_ID.test(fromId) || !QID.test(qid))
    throw new Error('Merge a local profile into a Wikidata item.');
  const [target] = await db
    .select({ qid: profiles.qid })
    .from(profiles)
    .where(eq(profiles.qid, qid))
    .limit(1);
  if (!target) {
    await db
      .update(profiles)
      .set({ qid, origin: 'wikidata', fetchedAt: null })
      .where(eq(profiles.qid, fromId));
  } else {
    await db.update(profileLinks).set({ qid }).where(eq(profileLinks.qid, fromId));
    await db.update(positions).set({ qid }).where(eq(positions.qid, fromId));
    // One verified holder per profile: the item's own holder stays; the local one's claim is closed.
    const [held] = await db
      .select({ id: profileClaims.id })
      .from(profileClaims)
      .where(and(eq(profileClaims.qid, qid), eq(profileClaims.state, 'verified')))
      .limit(1);
    if (held)
      await db
        .update(profileClaims)
        .set({ state: 'revoked', revokedAt: new Date(), revokedReason: 'merged' })
        .where(and(eq(profileClaims.qid, fromId), eq(profileClaims.state, 'verified')));
    await db.update(profileClaims).set({ qid }).where(eq(profileClaims.qid, fromId));
    await db.delete(profiles).where(eq(profiles.qid, fromId));
  }
  // Follows of both: one each.
  const already = await db
    .select({ accountId: follows.accountId })
    .from(follows)
    .where(and(eq(follows.kind, 'profile'), eq(follows.target, qid)));
  for (const row of already)
    await db
      .delete(follows)
      .where(
        and(
          eq(follows.kind, 'profile'),
          eq(follows.target, fromId),
          eq(follows.accountId, row.accountId),
        ),
      );
  await db
    .update(follows)
    .set({ target: qid })
    .where(and(eq(follows.kind, 'profile'), eq(follows.target, fromId)));
  await db
    .update(rewrites)
    .set({ voice: sql`jsonb_set(${rewrites.voice}, '{qid}', to_jsonb(${qid}::text))` })
    .where(sql`${rewrites.voice}->>'qid' = ${fromId}`);
  await db.update(profileAliases).set({ toId: qid }).where(eq(profileAliases.toId, fromId));
  await db.insert(profileAliases).values({ fromId, toId: qid }).onConflictDoNothing();
}

/** Where an old profile id leads now, if it was merged. */
export async function aliasOf(db: Db, id: string): Promise<string | null> {
  if (!PROFILE_ID.test(id)) return null;
  const [row] = await db
    .select({ toId: profileAliases.toId })
    .from(profileAliases)
    .where(eq(profileAliases.fromId, id))
    .limit(1);
  return row?.toId ?? null;
}
