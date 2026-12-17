/**
 * What goes when a person deletes their account. AccountKit deletes the
 * account itself and then calls `onAccountDeleted`; this removes what
 * BiasLens holds for that account. Every step reads by account id, so
 * running it twice finishes what a first run left.
 */
import { and, eq, inArray } from 'drizzle-orm';

import { revokeClaimAsWrong, OWNER_PROMPT_VERSION } from '@/lib/claims/voice';
import {
  authorProfiles,
  comments,
  follows,
  jobs,
  positions,
  profileClaims,
  profiles,
  profileSuggestions,
  rewrites,
  writtenArticles,
} from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

export interface Removed {
  articles: number;
  comments: number;
  claims: number;
  positions: number;
  ownTexts: number;
  simulationsUnsigned: number;
  jobs: number;
  suggestions: number;
  follows: number;
  /** The profile the account made for itself, with everything on it. */
  ownProfile: number;
  /** The account's author page (`/author/<handle>`); its handle is free again. */
  authorProfile: number;
}

export async function removeAccountData(db: Db, accountId: string): Promise<Removed> {
  // A profile they held: approvals come off (labels written again by code),
  // their own answers and stated positions are taken down, then deleted.
  const claims = await db
    .select({ id: profileClaims.id, state: profileClaims.state })
    .from(profileClaims)
    .where(eq(profileClaims.accountId, accountId));
  const claimIds = claims.map((claim) => claim.id);
  for (const claim of claims) {
    if (claim.state === 'verified') await revokeClaimAsWrong(db, claim.id);
  }
  const ownAnswers = claimIds.length
    ? await db
        .delete(rewrites)
        .where(
          and(
            inArray(rewrites.claimId, claimIds),
            eq(rewrites.promptVersion, OWNER_PROMPT_VERSION),
          ),
        )
        .returning({ id: rewrites.id })
    : [];
  const removedPositions = await db
    .delete(positions)
    .where(eq(positions.authorId, accountId))
    .returning({ id: positions.id });
  const removedClaims = await db
    .delete(profileClaims)
    .where(eq(profileClaims.accountId, accountId))
    .returning({ id: profileClaims.id });

  // A text they brought here is theirs and goes; a simulation they asked
  // for stays, no longer signed by anyone.
  const brought = await db
    .delete(rewrites)
    .where(and(eq(rewrites.authorId, accountId), eq(rewrites.simulated, false)))
    .returning({ id: rewrites.id });
  const unsigned = await db
    .update(rewrites)
    .set({ authorId: null })
    .where(eq(rewrites.authorId, accountId))
    .returning({ id: rewrites.id });

  // What they wrote: comments, then articles (comments under them go too).
  const removedComments = await db
    .delete(comments)
    .where(eq(comments.authorId, accountId))
    .returning({ id: comments.id });
  const articles = await db
    .delete(writtenArticles)
    .where(eq(writtenArticles.authorId, accountId))
    .returning({ id: writtenArticles.id });

  const removedJobs = await db
    .delete(jobs)
    .where(eq(jobs.requester, 'account:' + accountId))
    .returning({ id: jobs.id });

  const removedSuggestions = await db
    .delete(profileSuggestions)
    .where(eq(profileSuggestions.accountId, accountId))
    .returning({ id: profileSuggestions.id });

  // The account's own profile goes with it (its links, claims and positions
  // cascade); a profile it started for someone else stays, no longer its.
  const own = await db
    .delete(profiles)
    .where(and(eq(profiles.createdBy, accountId), eq(profiles.origin, 'self')))
    .returning({ qid: profiles.qid });
  await db.update(profiles).set({ createdBy: null }).where(eq(profiles.createdBy, accountId));

  const removedAuthor = await db
    .delete(authorProfiles)
    .where(eq(authorProfiles.accountId, accountId))
    .returning({ accountId: authorProfiles.accountId });

  const removedFollows = await db
    .delete(follows)
    .where(eq(follows.accountId, accountId))
    .returning({ id: follows.id });

  return {
    articles: articles.length,
    comments: removedComments.length,
    claims: removedClaims.length,
    positions: removedPositions.length,
    ownTexts: ownAnswers.length + brought.length,
    simulationsUnsigned: unsigned.length,
    jobs: removedJobs.length,
    suggestions: removedSuggestions.length,
    follows: removedFollows.length,
    ownProfile: own.length,
    authorProfile: removedAuthor.length,
  };
}
