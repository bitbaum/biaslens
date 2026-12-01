/**
 * Profiles that have a page: the people and outlets BiasLens has met in a
 * reading or was asked to simulate, and what ties them to its own material.
 * Every function takes the database, as in `lib/reports/store.ts`.
 */
import { user as users } from '@bitbaum/accountkit/auth/schema';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';

import type { Voice } from '@/lib/config/rewrite-modes';
import { profileLinks, profiles, rewrites, savedReports } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import type { Profile } from './profile';
import type { Works } from './works';

/** `answered`: the profile's verified holder wrote this answer themselves. */
export const RELATIONS = ['author', 'outlet', 'simulated', 'answered'] as const;
export type Relation = (typeof RELATIONS)[number];

export const QID = /^Q\d{1,12}$/;

export interface StoredProfile {
  qid: string;
  kind: 'person' | 'outlet';
  label: string;
  description: string | null;
  record: Profile | null;
  works: Works | null;
  fetchedAt: Date | null;
  createdAt: Date;
}

function toStored(row: typeof profiles.$inferSelect): StoredProfile {
  return {
    ...row,
    kind: row.kind === 'outlet' ? 'outlet' : 'person',
    record: (row.record ?? null) as Profile | null,
    works: (row.works ?? null) as Works | null,
  };
}

/** Create the profile if it is new. An existing one keeps its data. */
export async function ensureProfile(
  db: Db,
  input: { qid: string; kind: 'person' | 'outlet'; label: string; description: string | null },
): Promise<void> {
  if (!QID.test(input.qid)) throw new Error('Not a Wikidata item id.');
  await db
    .insert(profiles)
    .values({
      qid: input.qid,
      kind: input.kind,
      label: input.label.slice(0, 200),
      description: input.description?.slice(0, 400) ?? null,
    })
    .onConflictDoNothing();
}

export async function linkProfile(
  db: Db,
  input: { qid: string; relation: Relation; reportId: string; rewriteId?: string | null },
): Promise<void> {
  const rewriteId = input.rewriteId ?? null;
  await db
    .insert(profileLinks)
    .values({
      id: [input.qid, input.relation, input.reportId, rewriteId ?? ''].join(':'),
      qid: input.qid,
      relation: input.relation,
      reportId: input.reportId,
      rewriteId,
    })
    .onConflictDoNothing();
}

/** Has this reading already been tied to its author or outlet? */
export async function reportHasProfiles(db: Db, reportId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: profileLinks.id })
    .from(profileLinks)
    .where(
      and(
        eq(profileLinks.reportId, reportId),
        inArray(profileLinks.relation, ['author', 'outlet']),
      ),
    )
    .limit(1);
  return !!row;
}

export async function getProfile(db: Db, qid: string): Promise<StoredProfile | null> {
  if (!QID.test(qid)) return null;
  const [row] = await db.select().from(profiles).where(eq(profiles.qid, qid)).limit(1);
  return row ? toStored(row) : null;
}

export async function saveProfileData(
  db: Db,
  qid: string,
  data: { record: Profile | null; works: Works | null },
): Promise<void> {
  await db
    .update(profiles)
    .set({
      ...(data.record
        ? {
            record: data.record,
            label: data.record.label,
            description: data.record.description,
          }
        : {}),
      ...(data.works ? { works: data.works } : {}),
      fetchedAt: new Date(),
    })
    .where(eq(profiles.qid, qid));
}

export interface ProfileListItem {
  qid: string;
  kind: 'person' | 'outlet';
  label: string;
  description: string | null;
  readings: number;
  simulations: number;
}

/** Every profile, with how much BiasLens holds on it (public readings only). */
export async function listProfiles(db: Db): Promise<ProfileListItem[]> {
  const rows = await db
    .select({
      qid: profiles.qid,
      kind: profiles.kind,
      label: profiles.label,
      description: profiles.description,
      readings: sql<number>`count(*) filter (where ${profileLinks.relation} <> 'simulated' and ${savedReports.visibility} = 'public')::int`,
      simulations: sql<number>`count(*) filter (where ${profileLinks.relation} = 'simulated')::int`,
    })
    .from(profiles)
    .leftJoin(profileLinks, eq(profileLinks.qid, profiles.qid))
    .leftJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .groupBy(profiles.qid)
    .orderBy(profiles.label)
    .limit(500);
  return rows.map((row) => ({ ...row, kind: row.kind === 'outlet' ? 'outlet' : 'person' }));
}

export interface ProfileReading {
  relation: 'author' | 'outlet';
  reportId: string;
  title: string;
  url: string | null;
  createdAt: Date;
}

export interface ProfileSimulation {
  rewriteId: string;
  title: string;
  label: string;
  form: string;
  createdAt: Date;
  /** The signed-in reader who asked for it or brought it; null when they were not signed in. */
  authorName: string | null;
  /** Written outside BiasLens and pasted in. */
  supplied: boolean;
  /** The article it answers or retells. */
  about: { title: string; url: string | null; reportId: string | null };
  /** Approved by the profile's verified holder. */
  approved: boolean;
}

/**
 * What BiasLens itself holds on a profile. A reading made from pasted text is
 * unlisted, so it is not listed here either; a simulation is listed (it is AI
 * text under its label, not the article), but then without a link to the reading.
 */
export async function profileMaterial(
  db: Db,
  qid: string,
): Promise<{
  readings: ProfileReading[];
  simulations: ProfileSimulation[];
  answers: ProfileSimulation[];
}> {
  if (!QID.test(qid)) return { readings: [], simulations: [], answers: [] };
  const readings = await db
    .select({
      relation: profileLinks.relation,
      reportId: savedReports.id,
      title: savedReports.title,
      url: savedReports.url,
      createdAt: savedReports.createdAt,
    })
    .from(profileLinks)
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .where(
      and(
        eq(profileLinks.qid, qid),
        inArray(profileLinks.relation, ['author', 'outlet']),
        eq(savedReports.visibility, 'public'),
      ),
    )
    .orderBy(desc(savedReports.createdAt))
    .limit(100);
  const simulations = await db
    .select({
      rewriteId: rewrites.id,
      title: rewrites.title,
      label: rewrites.label,
      form: rewrites.form,
      createdAt: rewrites.createdAt,
      authorName: users.name,
      promptVersion: rewrites.promptVersion,
      reportId: savedReports.id,
      reportTitle: savedReports.title,
      reportUrl: savedReports.url,
      visibility: savedReports.visibility,
      relation: profileLinks.relation,
      approved: isNotNull(rewrites.approvedAt),
    })
    .from(profileLinks)
    .innerJoin(rewrites, eq(rewrites.id, profileLinks.rewriteId))
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .leftJoin(users, eq(users.id, rewrites.authorId))
    .where(
      and(
        eq(profileLinks.qid, qid),
        inArray(profileLinks.relation, ['simulated', 'answered']),
        isNull(rewrites.withdrawnAt),
      ),
    )
    .orderBy(desc(rewrites.createdAt))
    .limit(100);
  return {
    readings: readings.map((row) => ({
      ...row,
      relation: row.relation === 'outlet' ? 'outlet' : 'author',
    })),
    ...splitTexts(
      simulations.map((row) => ({
        relation: row.relation,
        rewriteId: row.rewriteId,
        title: row.title,
        label: row.label,
        form: row.form,
        createdAt: row.createdAt,
        authorName: row.authorName?.trim() || null,
        supplied: row.promptVersion.startsWith('supplied'),
        about: {
          title: row.reportTitle,
          url: row.reportUrl,
          reportId: row.visibility === 'public' ? row.reportId : null,
        },
        approved: !!row.approved,
      })),
    ),
  };
}

/** Simulations and the holder's own answers are listed apart. */
function splitTexts(rows: (ProfileSimulation & { relation: string })[]) {
  const pick = (relation: string) =>
    rows
      .filter((row) => row.relation === relation)
      .map((row): ProfileSimulation => {
        const item: Partial<typeof row> = { ...row };
        delete item.relation;
        return item as ProfileSimulation;
      });
  return { simulations: pick('simulated'), answers: pick('answered') };
}

/** One labelled simulation, only through the profile it belongs to. */
export async function getSimulation(db: Db, qid: string, rewriteId: string) {
  if (!QID.test(qid)) return null;
  const [row] = await db
    .select({
      id: rewrites.id,
      title: rewrites.title,
      text: rewrites.text,
      label: rewrites.label,
      form: rewrites.form,
      createdAt: rewrites.createdAt,
      reportId: savedReports.id,
      reportTitle: savedReports.title,
      reportUrl: savedReports.url,
      visibility: savedReports.visibility,
      language: savedReports.language,
      voiceNotes: rewrites.voiceNotes,
      revisesId: rewrites.revisesId,
      authorName: users.name,
      promptVersion: rewrites.promptVersion,
      modelId: rewrites.modelId,
      simulated: rewrites.simulated,
      approvedAt: rewrites.approvedAt,
      claimId: rewrites.claimId,
      voice: rewrites.voice,
    })
    .from(profileLinks)
    .innerJoin(rewrites, eq(rewrites.id, profileLinks.rewriteId))
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .leftJoin(users, eq(users.id, rewrites.authorId))
    .where(
      and(
        eq(profileLinks.qid, qid),
        inArray(profileLinks.relation, ['simulated', 'answered']),
        eq(profileLinks.rewriteId, rewriteId),
        isNull(rewrites.withdrawnAt),
      ),
    )
    .limit(1);
  return row ?? null;
}

/**
 * Simulations of a person written before profiles existed: each already
 * carries the Wikidata item it was checked against, so it can be tied to a
 * profile without a new lookup. Safe to run again; returns how many it tied.
 */
export async function backfillSimulations(db: Db): Promise<number> {
  const rows = await db
    .select({ id: rewrites.id, reportId: rewrites.reportId, voice: rewrites.voice })
    .from(rewrites)
    .leftJoin(profileLinks, eq(profileLinks.rewriteId, rewrites.id))
    .where(
      and(
        eq(rewrites.simulated, true),
        sql`${rewrites.voice}->>'kind' = 'person'`,
        isNotNull(sql`${rewrites.voice}->>'qid'`),
        sql`${profileLinks.id} is null`,
      ),
    )
    .limit(500);
  let tied = 0;
  for (const row of rows) {
    const voice = row.voice as Voice;
    if (voice.kind !== 'person' || !voice.qid || !QID.test(voice.qid)) continue;
    await ensureProfile(db, {
      qid: voice.qid,
      kind: 'person',
      label: voice.name,
      description: null,
    });
    await linkProfile(db, {
      qid: voice.qid,
      relation: 'simulated',
      reportId: row.reportId,
      rewriteId: row.id,
    });
    tied++;
  }
  return tied;
}
