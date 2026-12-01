/**
 * Claims on profiles: who says a profile is theirs, how far the proof got,
 * and who holds it. Every function takes the database, as in
 * `lib/entities/store.ts`. A claim is verified only by `verifyClaim`, which
 * the route calls after `checkClaim` read the code back.
 */
import { createId } from '@paralleldrive/cuid2';
import { and, desc, eq, inArray } from 'drizzle-orm';

import { profileClaims, profiles } from '@/lib/db/schema';
import { PROFILE_ID } from '@/lib/entities/store';
import type { Db } from '@/lib/reports/store';

import { newCode, type CheckNote, type ClaimAddress, type ClaimMethod } from './proof';

export const CLAIM_STATES = ['pending', 'verified', 'revoked'] as const;
export type ClaimState = (typeof CLAIM_STATES)[number];

/** released and withdrawn by the account; wrong: found not to be theirs (`revokeClaimAsWrong`). */
export const REVOKED_REASONS = ['released', 'withdrawn', 'wrong', 'merged'] as const;
export type RevokedReason = (typeof REVOKED_REASONS)[number];

export interface StoredClaim {
  id: string;
  qid: string;
  accountId: string;
  state: ClaimState;
  method: ClaimMethod;
  address: string | null;
  addressSource: string | null;
  code: string;
  proofUrl: string | null;
  checkNote: CheckNote | null;
  checkedAt: Date | null;
  verifiedAt: Date | null;
  createdAt: Date;
}

function toStored(row: typeof profileClaims.$inferSelect): StoredClaim {
  return {
    id: row.id,
    qid: row.qid,
    accountId: row.accountId,
    state: row.state as ClaimState,
    method: row.method as ClaimMethod,
    address: row.address,
    addressSource: row.addressSource,
    code: row.code,
    proofUrl: row.proofUrl,
    checkNote: row.checkNote as CheckNote | null,
    checkedAt: row.checkedAt,
    verifiedAt: row.verifiedAt,
    createdAt: row.createdAt,
  };
}

/** What anyone may know about who holds a profile: the proof, not the account. */
export interface PublicClaim {
  /** account: the profile was made by this account for itself; there is no address to prove. */
  method: 'x' | 'website' | 'account';
  address: string | null;
  proofUrl: string | null;
  verifiedAt: Date;
}

export async function verifiedClaim(
  db: Db,
  qid: string,
): Promise<(PublicClaim & { id: string; accountId: string }) | null> {
  if (!PROFILE_ID.test(qid)) return null;
  const [row] = await db
    .select()
    .from(profileClaims)
    .where(and(eq(profileClaims.qid, qid), eq(profileClaims.state, 'verified')))
    .limit(1);
  if (!row || !row.verifiedAt || row.method === 'none') return null;
  if (row.method !== 'account' && !row.address) return null;
  return {
    id: row.id,
    accountId: row.accountId,
    method: row.method as PublicClaim['method'],
    address: row.address,
    proofUrl: row.proofUrl,
    verifiedAt: row.verifiedAt,
  };
}

/** Does this account hold the profile, with proof? The gate for everything an owner may do. */
export async function isVerifiedOwner(db: Db, qid: string, accountId: string): Promise<boolean> {
  return (await verifiedClaim(db, qid))?.accountId === accountId;
}

/** This account's open or verified claim on a profile. */
export async function claimOf(db: Db, qid: string, accountId: string): Promise<StoredClaim | null> {
  if (!PROFILE_ID.test(qid)) return null;
  const [row] = await db
    .select()
    .from(profileClaims)
    .where(
      and(
        eq(profileClaims.qid, qid),
        eq(profileClaims.accountId, accountId),
        inArray(profileClaims.state, ['pending', 'verified']),
      ),
    )
    .orderBy(desc(profileClaims.createdAt))
    .limit(1);
  return row ? toStored(row) : null;
}

export async function getClaim(db: Db, id: string): Promise<StoredClaim | null> {
  const [row] = await db.select().from(profileClaims).where(eq(profileClaims.id, id)).limit(1);
  return row ? toStored(row) : null;
}

/**
 * Begin a claim, or move an open one to another listed address. The code is
 * kept for the life of the claim, so a post already made stays valid.
 * `address` null: the record lists nothing that can carry a code; the claim
 * waits as pending.
 */
export async function startClaim(
  db: Db,
  input: { qid: string; accountId: string; address: ClaimAddress | null },
): Promise<StoredClaim> {
  const open = await claimOf(db, input.qid, input.accountId);
  const target = {
    method: input.address?.method ?? ('none' as const),
    address: input.address?.address ?? null,
    addressSource: input.address?.source ?? null,
  };
  if (open?.state === 'verified') return open;
  if (open) {
    if (open.method === target.method && open.address === target.address) return open;
    const [row] = await db
      .update(profileClaims)
      .set({ ...target, checkNote: null, checkedAt: null })
      .where(eq(profileClaims.id, open.id))
      .returning();
    return toStored(row!);
  }
  const [row] = await db
    .insert(profileClaims)
    .values({
      id: createId(),
      qid: input.qid,
      accountId: input.accountId,
      state: 'pending',
      code: newCode(),
      ...target,
    })
    .returning();
  return toStored(row!);
}

/** A check that did not verify: the claim stays pending and remembers why. */
export async function noteCheck(db: Db, id: string, note: CheckNote): Promise<void> {
  await db
    .update(profileClaims)
    .set({ checkNote: note, checkedAt: new Date() })
    .where(and(eq(profileClaims.id, id), eq(profileClaims.state, 'pending')));
}

/**
 * The code was read back. False when someone else's claim on the profile was
 * verified first: the database allows one verified claim per profile.
 */
export async function verifyClaim(db: Db, id: string, proofUrl: string): Promise<boolean> {
  const now = new Date();
  try {
    const rows = await db
      .update(profileClaims)
      .set({ state: 'verified', proofUrl, checkNote: null, checkedAt: now, verifiedAt: now })
      .where(and(eq(profileClaims.id, id), eq(profileClaims.state, 'pending')))
      .returning({ id: profileClaims.id });
    return rows.length === 1;
  } catch (error) {
    const text =
      String((error as { message?: string }).message) +
      String((error as { cause?: { message?: string } }).cause?.message);
    if (/ProfileClaim_one_verified_key|23505/.test(text)) return false;
    throw error;
  }
}

/** The account gives up its claim: withdrawn while pending, released once verified. */
export async function revokeClaim(db: Db, id: string, accountId: string): Promise<boolean> {
  const claim = await getClaim(db, id);
  if (!claim || claim.accountId !== accountId || claim.state === 'revoked') return false;
  const reason: Exclude<RevokedReason, 'wrong'> =
    claim.state === 'verified' ? 'released' : 'withdrawn';
  await db
    .update(profileClaims)
    .set({ state: 'revoked', revokedAt: new Date(), revokedReason: reason })
    .where(eq(profileClaims.id, id));
  return true;
}

export interface AccountClaim {
  qid: string;
  label: string;
  state: 'pending' | 'verified';
  createdAt: Date;
}

/** The profiles an account holds or has asked for, for its desk. */
export async function claimsOfAccount(db: Db, accountId: string): Promise<AccountClaim[]> {
  const rows = await db
    .select({
      qid: profileClaims.qid,
      label: profiles.label,
      state: profileClaims.state,
      createdAt: profileClaims.createdAt,
    })
    .from(profileClaims)
    .innerJoin(profiles, eq(profiles.qid, profileClaims.qid))
    .where(
      and(
        eq(profileClaims.accountId, accountId),
        inArray(profileClaims.state, ['pending', 'verified']),
      ),
    )
    .orderBy(desc(profileClaims.createdAt))
    .limit(50);
  return rows.map((row) => ({ ...row, state: row.state === 'verified' ? 'verified' : 'pending' }));
}
