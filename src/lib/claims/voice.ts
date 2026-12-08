/**
 * What the verified holder of a profile can do with the voice BiasLens gives
 * them: approve a simulation, change it (their correction becomes a stated
 * position), write their own answer, and take back what they stated. Every
 * function that changes something checks `isVerifiedOwner` itself, so no
 * route can reach these effects without the proof.
 *
 * Labels are derived here from a text's state and stored with it; nothing
 * else writes them (`labelFor`).
 */
import { createId } from '@paralleldrive/cuid2';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';

import { isOutputLanguage, writingLanguage, type OutputLanguage } from '@/lib/config/languages';
import type { Voice } from '@/lib/config/rewrite-modes';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import {
  positions,
  profileClaims,
  profileLinks,
  profiles,
  rewrites,
  savedReports,
} from '@/lib/db/schema';
import { linkProfile, PROFILE_ID } from '@/lib/entities/store';
import { newPublicId, type Db } from '@/lib/reports/store';
import { PUBLIC_ID } from '@/lib/reports/public-id';
import { rewriteLabel } from '@/lib/rewrite/run';

import { verifiedClaim } from './store';

/** The prompt version of a text the holder wrote themselves: no model, no prompt. */
export const OWNER_PROMPT_VERSION = 'owner@1' as const;

export const POSITION_ORIGINS = ['stated', 'cited', 'changed'] as const;
export type PositionOrigin = (typeof POSITION_ORIGINS)[number];

export class NotOwner extends Error {
  constructor() {
    super('Only the verified holder of this profile can do this.');
    this.name = 'NotOwner';
  }
}

const DATE_LOCALE: Record<OutputLanguage, string> = {
  en: 'en-GB',
  de: 'de-DE',
  'de-CH': 'de-CH',
  fr: 'fr-CH',
  ru: 'ru-RU',
};

export function labelDate(date: Date, language: OutputLanguage): string {
  return new Intl.DateTimeFormat(DATE_LOCALE[language], {
    timeZone: 'Europe/Zurich',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * The one label a text carries, from its state. A holder's own answer is the
 * only text that may say a person wrote it, and only `publishOwnAnswer` gives a
 * text that prompt version.
 */
export function labelFor(
  row: {
    voice: Voice;
    promptVersion: string;
    approvedAt: Date | null;
    claimId: string | null;
    revisesId: string | null;
  },
  language: OutputLanguage,
): string {
  const labels = rewriteCopy(language).labels;
  if (row.voice.kind === 'person') {
    const name = row.voice.name;
    if (row.promptVersion === OWNER_PROMPT_VERSION && row.claimId) return labels.personOwn(name);
    if (row.approvedAt && row.claimId)
      return labels.personApproved(name, labelDate(row.approvedAt, language));
    if (row.claimId && row.revisesId) return labels.personChangedByHolder(name);
  }
  return rewriteLabel(row.voice, language, row.promptVersion.startsWith('supplied'));
}

/** The language a text's label is written in: the reading's, with Swiss spelling for a .ch source. */
function readingLanguage(report: { language: string; url: string | null }): OutputLanguage {
  return writingLanguage(isOutputLanguage(report.language) ? report.language : 'en', report.url);
}

/** A simulation (or the holder's own answer) together with the profile it is on and its reading. */
async function textOnProfile(db: Db, rewriteId: string) {
  if (!PUBLIC_ID.test(rewriteId)) return null;
  const [row] = await db
    .select({
      id: rewrites.id,
      voice: rewrites.voice,
      promptVersion: rewrites.promptVersion,
      approvedAt: rewrites.approvedAt,
      claimId: rewrites.claimId,
      revisesId: rewrites.revisesId,
      withdrawnAt: rewrites.withdrawnAt,
      qid: profileLinks.qid,
      language: savedReports.language,
      url: savedReports.url,
    })
    .from(rewrites)
    .innerJoin(
      profileLinks,
      and(
        eq(profileLinks.rewriteId, rewrites.id),
        inArray(profileLinks.relation, ['simulated', 'answered']),
      ),
    )
    .innerJoin(savedReports, eq(savedReports.id, rewrites.reportId))
    .where(eq(rewrites.id, rewriteId))
    .limit(1);
  if (!row || row.withdrawnAt) return null;
  return { ...row, voice: row.voice as Voice };
}

/** The holder's verified claim on this profile, or `NotOwner`. */
async function ownClaim(db: Db, qid: string, accountId: string) {
  const claim = await verifiedClaim(db, qid);
  if (!claim || claim.accountId !== accountId) throw new NotOwner();
  return claim;
}

/** Approve a simulation of yourself, or take the approval back. Returns the new label. */
export async function setApproval(
  db: Db,
  input: { accountId: string; rewriteId: string; approved: boolean },
): Promise<string> {
  const text = await textOnProfile(db, input.rewriteId);
  if (!text || text.voice.kind !== 'person') throw new NotOwner();
  const claim = await ownClaim(db, text.qid, input.accountId);
  if (text.promptVersion === OWNER_PROMPT_VERSION) return labelFor(text, readingLanguage(text));
  const state = {
    approvedAt: input.approved ? new Date() : null,
    // Approving ties the text to the claim; taking it back keeps the tie only
    // where the holder also changed the text.
    claimId: input.approved ? claim.id : text.revisesId && text.claimId ? text.claimId : null,
  };
  const label = labelFor({ ...text, ...state }, readingLanguage(text));
  // On an own profile, approving a draft publishes it; taking the approval
  // back hides it again, unless the holder lets its AI voice publish freely.
  const [profile] = await db
    .select({ origin: profiles.origin, autoPublish: profiles.autoPublish })
    .from(profiles)
    .where(eq(profiles.qid, text.qid))
    .limit(1);
  const own = profile?.origin === 'self';
  await db
    .update(rewrites)
    .set({
      ...state,
      label,
      ...(own ? { held: input.approved ? false : !profile.autoPublish } : {}),
    })
    .where(eq(rewrites.id, text.id));
  return label;
}

/** Whether an own profile's AI voice publishes without asking its holder first. */
export async function setAutoPublish(
  db: Db,
  input: { accountId: string; qid: string; on: boolean },
): Promise<void> {
  await ownClaim(db, input.qid, input.accountId);
  await db
    .update(profiles)
    .set({ autoPublish: input.on })
    .where(and(eq(profiles.qid, input.qid), eq(profiles.origin, 'self')));
}

export interface StoredPosition {
  id: string;
  origin: PositionOrigin;
  text: string;
  passage: string | null;
  rewriteId: string | null;
  sourceUrl: string | null;
  sourceTitle: string | null;
  createdAt: Date;
}

/** A position, recorded where it began. A reader's is `changed`; only the holder's is `stated`. */
export async function recordPosition(
  db: Db,
  input: {
    qid: string;
    accountId: string | null;
    text: string;
    passage: string | null;
    rewriteId: string | null;
  },
): Promise<PositionOrigin> {
  const claim = input.accountId ? await verifiedClaim(db, input.qid) : null;
  const stated = !!claim && claim.accountId === input.accountId;
  await db.insert(positions).values({
    id: createId(),
    qid: input.qid,
    origin: stated ? 'stated' : 'changed',
    text: input.text.slice(0, 600),
    authorId: input.accountId,
    claimId: stated ? claim.id : null,
    rewriteId: input.rewriteId,
    passage: input.passage?.slice(0, 400) ?? null,
  });
  return stated ? 'stated' : 'changed';
}

/**
 * What a later simulation of this person is given as their own positions:
 * stated by the verified holder or cited from a work, never a reader's change.
 */
export async function promptPositions(
  db: Db,
  qid: string,
): Promise<{ origin: 'stated' | 'cited'; text: string; source: string | null }[]> {
  if (!PROFILE_ID.test(qid)) return [];
  const rows = await db
    .select({
      origin: positions.origin,
      text: positions.text,
      sourceTitle: positions.sourceTitle,
      sourceUrl: positions.sourceUrl,
    })
    .from(positions)
    .where(
      and(
        eq(positions.qid, qid),
        inArray(positions.origin, ['stated', 'cited']),
        isNull(positions.withdrawnAt),
      ),
    )
    .orderBy(desc(positions.createdAt))
    .limit(20);
  return rows
    .filter((row) => row.origin === 'stated' || row.origin === 'cited')
    .map((row) => ({
      origin: row.origin as 'stated' | 'cited',
      text: row.text,
      source: row.origin === 'cited' ? (row.sourceTitle ?? row.sourceUrl) : null,
    }));
}

/** The holder's stated positions, for their own page. */
export async function statedPositions(db: Db, qid: string): Promise<StoredPosition[]> {
  if (!PROFILE_ID.test(qid)) return [];
  const rows = await db
    .select()
    .from(positions)
    .where(
      and(eq(positions.qid, qid), eq(positions.origin, 'stated'), isNull(positions.withdrawnAt)),
    )
    .orderBy(desc(positions.createdAt))
    .limit(100);
  return rows.map((row) => ({ ...row, origin: row.origin as PositionOrigin }));
}

/** Positions cited from examined articles for a profile page. */
export async function citedPositions(db: Db, qid: string, limit = 12): Promise<StoredPosition[]> {
  if (!PROFILE_ID.test(qid)) return [];
  const rows = await db
    .select()
    .from(positions)
    .where(
      and(eq(positions.qid, qid), eq(positions.origin, 'cited'), isNull(positions.withdrawnAt)),
    )
    .orderBy(desc(positions.createdAt))
    .limit(limit);
  return rows.map((row) => ({ ...row, origin: row.origin as PositionOrigin }));
}

/**
 * Record positions cited from a public examined work, deduplicated by text and
 * source URL so re-attaching a reading does not duplicate entries.
 */
export async function recordCitedPositions(
  db: Db,
  qid: string,
  entries: {
    text: string;
    sourceUrl: string | null;
    sourceTitle: string | null;
    passage: string | null;
  }[],
): Promise<number> {
  if (!PROFILE_ID.test(qid) || entries.length === 0) return 0;
  const existing = await db
    .select({ text: positions.text, sourceUrl: positions.sourceUrl })
    .from(positions)
    .where(
      and(eq(positions.qid, qid), eq(positions.origin, 'cited'), isNull(positions.withdrawnAt)),
    );
  const seen = new Set(
    existing.map((row) => `${row.sourceUrl ?? ''}::${row.text.trim().toLowerCase()}`),
  );
  let added = 0;
  for (const entry of entries) {
    const text = entry.text.trim().replace(/\s+/g, ' ').slice(0, 600);
    if (text.length < 15) continue;
    const key = `${entry.sourceUrl ?? ''}::${text.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    await db.insert(positions).values({
      id: createId(),
      qid,
      origin: 'cited',
      text,
      sourceUrl: entry.sourceUrl?.slice(0, 500) ?? null,
      sourceTitle: entry.sourceTitle?.slice(0, 300) ?? null,
      passage: entry.passage?.trim().slice(0, 400) ?? null,
    });
    added++;
  }
  return added;
}

/** The holder takes back something they stated; later simulations no longer get it. */
/**
 * A position the holder states directly, written or dictated on My voice: kept
 * in their words as `stated`, under their claim. Returns its id.
 */
export async function statePosition(
  db: Db,
  input: { accountId: string; qid: string; text: string },
): Promise<string> {
  const claim = await ownClaim(db, input.qid, input.accountId);
  const id = createId();
  await db.insert(positions).values({
    id,
    qid: input.qid,
    origin: 'stated',
    text: input.text.slice(0, 600),
    authorId: input.accountId,
    claimId: claim.id,
    rewriteId: null,
    passage: null,
  });
  return id;
}

export async function withdrawPosition(
  db: Db,
  input: { accountId: string; positionId: string },
): Promise<void> {
  const [row] = await db
    .select({ qid: positions.qid, origin: positions.origin })
    .from(positions)
    .where(eq(positions.id, input.positionId))
    .limit(1);
  if (!row || row.origin !== 'stated') throw new NotOwner();
  await ownClaim(db, row.qid, input.accountId);
  await db
    .update(positions)
    .set({ withdrawnAt: new Date() })
    .where(eq(positions.id, input.positionId));
}

/**
 * The holder's own answer to a reading, written or dictated by them. No model
 * runs. The only path that can label a text as written by the person.
 */
export async function publishOwnAnswer(
  db: Db,
  input: {
    accountId: string;
    qid: string;
    name: string;
    reportId: string;
    title: string;
    text: string;
  },
): Promise<string> {
  const claim = await ownClaim(db, input.qid, input.accountId);
  const [report] = await db
    .select({ id: savedReports.id, language: savedReports.language, url: savedReports.url })
    .from(savedReports)
    .where(eq(savedReports.id, input.reportId))
    .limit(1);
  if (!report) throw new Error('Unknown reading.');
  const voice: Voice = { kind: 'person', name: input.name, qid: input.qid };
  const id = newPublicId();
  await db.insert(rewrites).values({
    id,
    reportId: report.id,
    form: 'response',
    voice,
    length: 'full',
    title: input.title.slice(0, 200),
    text: input.text,
    label: labelFor(
      {
        voice,
        promptVersion: OWNER_PROMPT_VERSION,
        approvedAt: null,
        claimId: claim.id,
        revisesId: null,
      },
      readingLanguage(report),
    ),
    simulated: false,
    authorId: input.accountId,
    claimId: claim.id,
    modelId: null,
    promptVersion: OWNER_PROMPT_VERSION,
  });
  await linkProfile(db, {
    qid: input.qid,
    relation: 'answered',
    reportId: report.id,
    rewriteId: id,
  });
  return id;
}

/**
 * A claim found to be wrong (not merely given up): everything done under it
 * is undone. Approvals are taken back, the holder's changes stay as AI text
 * under the ordinary label, their own answers are taken down, and what they
 * stated no longer reaches a prompt. A plain release keeps all of it.
 * No screen calls this yet; it is run by the operator.
 */
export async function revokeClaimAsWrong(db: Db, claimId: string): Promise<void> {
  await db
    .update(profileClaims)
    .set({ state: 'revoked', revokedAt: new Date(), revokedReason: 'wrong' })
    .where(eq(profileClaims.id, claimId));
  await db
    .update(positions)
    .set({ withdrawnAt: new Date() })
    .where(and(eq(positions.claimId, claimId), isNull(positions.withdrawnAt)));
  const touched = await db
    .select({
      id: rewrites.id,
      voice: rewrites.voice,
      promptVersion: rewrites.promptVersion,
      revisesId: rewrites.revisesId,
      language: savedReports.language,
      url: savedReports.url,
    })
    .from(rewrites)
    .innerJoin(savedReports, eq(savedReports.id, rewrites.reportId))
    .where(eq(rewrites.claimId, claimId));
  for (const row of touched) {
    if (row.promptVersion === OWNER_PROMPT_VERSION) {
      await db.update(rewrites).set({ withdrawnAt: new Date() }).where(eq(rewrites.id, row.id));
      continue;
    }
    const state = { approvedAt: null, claimId: null };
    await db
      .update(rewrites)
      .set({
        ...state,
        label: labelFor(
          {
            voice: row.voice as Voice,
            promptVersion: row.promptVersion,
            revisesId: row.revisesId,
            ...state,
          },
          readingLanguage(row),
        ),
      })
      .where(eq(rewrites.id, row.id));
  }
}

export interface VoiceItem {
  id: string;
  title: string;
  reportTitle: string;
  createdAt: Date;
  /** yours: written by the holder; approved; changed: changed by the holder, not yet approved; open. */
  state: 'yours' | 'approved' | 'changed' | 'open';
  /** A draft of an own profile's AI voice: not published until approved. */
  held: boolean;
}

/** Everything in this person's voice, newest first, with where the holder stands on each. */
export async function voiceItems(db: Db, qid: string): Promise<VoiceItem[]> {
  if (!PROFILE_ID.test(qid)) return [];
  const rows = await db
    .select({
      id: rewrites.id,
      title: rewrites.title,
      reportTitle: savedReports.title,
      createdAt: rewrites.createdAt,
      promptVersion: rewrites.promptVersion,
      approvedAt: rewrites.approvedAt,
      claimId: rewrites.claimId,
      revisesId: rewrites.revisesId,
      held: rewrites.held,
    })
    .from(profileLinks)
    .innerJoin(rewrites, eq(rewrites.id, profileLinks.rewriteId))
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .where(
      and(
        eq(profileLinks.qid, qid),
        inArray(profileLinks.relation, ['simulated', 'answered']),
        isNull(rewrites.withdrawnAt),
      ),
    )
    .orderBy(desc(rewrites.createdAt))
    .limit(200);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    reportTitle: row.reportTitle,
    createdAt: row.createdAt,
    held: row.held,
    state:
      row.promptVersion === OWNER_PROMPT_VERSION
        ? 'yours'
        : row.approvedAt
          ? 'approved'
          : row.claimId && row.revisesId
            ? 'changed'
            : 'open',
  }));
}
