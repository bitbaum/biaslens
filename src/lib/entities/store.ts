/**
 * Profiles that have a page: the people and outlets BiasLens has met in a
 * reading or was asked to simulate, and what ties them to its own material.
 * Every function takes the database, as in `lib/reports/store.ts`.
 */
import { user as users } from '@bitbaum/accountkit/auth/schema';
import { and, desc, eq, inArray, isNotNull, isNull, sql } from 'drizzle-orm';

import type { ClaimSupport, Report } from '@/lib/analysis/report';
import type { Voice } from '@/lib/config/rewrite-modes';
import { isTechniqueId, type TechniqueId } from '@/lib/domain/techniques';
import { profileLinks, profiles, rewrites, savedReports } from '@/lib/db/schema';
import { placesOfProfile } from '@/lib/places/catalog';
import type { Db } from '@/lib/reports/store';

import { asProfileKind, type Profile, type ProfileKind } from './profile';
import type { Works } from './works';

/** `answered`: the profile's verified holder wrote this answer themselves. */
export const RELATIONS = ['author', 'outlet', 'simulated', 'answered'] as const;
export type Relation = (typeof RELATIONS)[number];

export const QID = /^Q\d{1,12}$/;
/** A profile's id: a Wikidata item, or a local id (`L`, a letter, 11 letters or digits) that can never look like one. */
import { LOCAL_ID, PROFILE_ID } from './ids';

export { LOCAL_ID, PROFILE_ID };

export interface StoredProfile {
  qid: string;
  kind: ProfileKind;
  label: string;
  description: string | null;
  record: Profile | null;
  works: Works | null;
  fetchedAt: Date | null;
  createdAt: Date;
  /** wikidata | self | reader: where the profile came from (plan: docs/plans/2026-12-01-own-profiles.md). */
  origin: ProfileOrigin;
  createdBy: string | null;
  /** For self and reader profiles: the links it rests on. */
  sources: { url: string; title: string | null; readAt?: string }[];
  /** For an own profile: its AI voice publishes without asking first. */
  autoPublish: boolean;
}

export const PROFILE_ORIGINS = ['wikidata', 'self', 'reader'] as const;
export type ProfileOrigin = (typeof PROFILE_ORIGINS)[number];

function toStored(row: typeof profiles.$inferSelect): StoredProfile {
  return {
    ...row,
    kind: asProfileKind(row.kind),
    record: (row.record ?? null) as Profile | null,
    works: (row.works ?? null) as Works | null,
    origin: (PROFILE_ORIGINS as readonly string[]).includes(row.origin)
      ? (row.origin as ProfileOrigin)
      : 'wikidata',
    sources: (Array.isArray(row.sources) ? row.sources : []) as StoredProfile['sources'],
  };
}

/** Create the profile if it is new. An existing one keeps its data. */
export async function ensureProfile(
  db: Db,
  input: { qid: string; kind: ProfileKind; label: string; description: string | null },
): Promise<void> {
  if (!PROFILE_ID.test(input.qid)) throw new Error('Not a profile id.');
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
  if (!PROFILE_ID.test(qid)) return null;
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
  kind: ProfileKind;
  label: string;
  description: string | null;
  readings: number;
  simulations: number;
  places: string[];
}

/** Every profile, with how much BiasLens holds on it (public readings only). */
export async function listProfiles(db: Db): Promise<ProfileListItem[]> {
  const rows = await db
    .select({
      qid: profiles.qid,
      kind: profiles.kind,
      label: profiles.label,
      description: profiles.description,
      record: profiles.record,
      readings: sql<number>`count(*) filter (where ${profileLinks.relation} <> 'simulated' and ${savedReports.visibility} = 'public')::int`,
      simulations: sql<number>`count(*) filter (where ${profileLinks.relation} = 'simulated' and not coalesce(${rewrites.held}, false))::int`,
    })
    .from(profiles)
    .leftJoin(profileLinks, eq(profileLinks.qid, profiles.qid))
    .leftJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .leftJoin(rewrites, eq(rewrites.id, profileLinks.rewriteId))
    .groupBy(profiles.qid)
    .orderBy(profiles.label)
    .limit(500);
  // A profile whose name is still its bare id is left out until a refresh names it.
  return rows
    .filter((row) => !QID.test(row.label))
    .map((row) => ({
      qid: row.qid,
      kind: asProfileKind(row.kind),
      label: row.label,
      description: row.description,
      readings: row.readings,
      simulations: row.simulations,
      places: placesOfProfile((row.record ?? null) as Profile | null, row.description),
    }));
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
  if (!PROFILE_ID.test(qid)) return { readings: [], simulations: [], answers: [] };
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
        eq(rewrites.held, false),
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
  if (!PROFILE_ID.test(qid)) return null;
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
      held: rewrites.held,
      signedIn: isNotNull(rewrites.authorId),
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

export interface ArgumentItem {
  id: string;
  title: string;
  text: string;
  label: string;
  voice: Voice;
  modelId: string | null;
  createdAt: Date;
  inReplyToId: string | null;
  /** Whose profile the text is on, when it is a person's. */
  profileQid: string | null;
  depth: number;
}

export interface Argument {
  report: { id: string; title: string; url: string | null; listed: boolean; language: string };
  /** In reading order: each text, then the answers to it, oldest first. */
  items: ArgumentItem[];
}

/** At most this many texts and levels: an argument page stays a page. */
const ARGUMENT_MAX_ITEMS = 60;
const ARGUMENT_MAX_DEPTH = 12;

/**
 * The argument a simulation belongs to: up its chain of answers to the first
 * text, then every answer below it. Withdrawn texts are left out, and so are
 * the answers under them.
 */
export async function argumentOf(db: Db, rewriteId: string): Promise<Argument | null> {
  const columns = {
    id: rewrites.id,
    title: rewrites.title,
    text: rewrites.text,
    label: rewrites.label,
    voice: rewrites.voice,
    modelId: rewrites.modelId,
    createdAt: rewrites.createdAt,
    inReplyToId: rewrites.inReplyToId,
    reportId: rewrites.reportId,
    withdrawnAt: rewrites.withdrawnAt,
    held: rewrites.held,
  };
  const one = async (id: string) =>
    (await db.select(columns).from(rewrites).where(eq(rewrites.id, id)).limit(1))[0] ?? null;
  let root = await one(rewriteId);
  if (!root || root.withdrawnAt || root.held) return null;
  for (let step = 0; root.inReplyToId && step < ARGUMENT_MAX_DEPTH; step++) {
    const up = await one(root.inReplyToId);
    if (!up || up.withdrawnAt || up.held) break;
    root = up;
  }
  const [report] = await db
    .select({
      id: savedReports.id,
      title: savedReports.title,
      url: savedReports.url,
      visibility: savedReports.visibility,
      language: savedReports.language,
    })
    .from(savedReports)
    .where(eq(savedReports.id, root.reportId))
    .limit(1);
  if (!report) return null;

  type Row = typeof root;
  const children = new Map<string, Row[]>();
  let frontier = [root.id];
  let count = 1;
  for (let depth = 0; frontier.length && depth < ARGUMENT_MAX_DEPTH; depth++) {
    const rows = await db
      .select(columns)
      .from(rewrites)
      .where(
        and(
          inArray(rewrites.inReplyToId, frontier),
          isNull(rewrites.withdrawnAt),
          eq(rewrites.held, false),
        ),
      )
      .orderBy(rewrites.createdAt)
      .limit(ARGUMENT_MAX_ITEMS);
    frontier = [];
    for (const row of rows) {
      if (count >= ARGUMENT_MAX_ITEMS) break;
      count++;
      const list = children.get(row.inReplyToId!) ?? [];
      list.push(row);
      children.set(row.inReplyToId!, list);
      frontier.push(row.id);
    }
  }

  const ordered: { row: Row; depth: number }[] = [];
  const walk = (row: Row, depth: number) => {
    ordered.push({ row, depth });
    for (const child of children.get(row.id) ?? []) walk(child, depth + 1);
  };
  walk(root, 0);

  const links = await db
    .select({ rewriteId: profileLinks.rewriteId, qid: profileLinks.qid })
    .from(profileLinks)
    .where(
      and(
        inArray(
          profileLinks.rewriteId,
          ordered.map(({ row }) => row.id),
        ),
        eq(profileLinks.relation, 'simulated'),
      ),
    );
  const qidOf = new Map(links.map((link) => [link.rewriteId, link.qid]));
  return {
    report: {
      id: report.id,
      title: report.title,
      url: report.url,
      listed: report.visibility === 'public',
      language: report.language,
    },
    items: ordered.map(({ row, depth }) => ({
      id: row.id,
      title: row.title,
      text: row.text,
      label: row.label,
      voice: row.voice as Voice,
      modelId: row.modelId,
      createdAt: row.createdAt,
      inReplyToId: row.inReplyToId,
      profileQid: qidOf.get(row.id) ?? null,
      depth,
    })),
  };
}

export interface RecentArgument {
  rootId: string;
  reportId: string;
  articleTitle: string;
  voices: Voice[];
  turns: number;
  latestAt: Date;
}

/**
 * Recent public multi-voice arguments (threads with at least one reply on a
 * public reading), newest activity first. Withdrawn and held turns are omitted.
 */
export async function recentArguments(db: Db, limit = 8): Promise<RecentArgument[]> {
  const replies = await db
    .select({
      id: rewrites.id,
      reportId: rewrites.reportId,
      articleTitle: savedReports.title,
      createdAt: rewrites.createdAt,
    })
    .from(rewrites)
    .innerJoin(savedReports, eq(savedReports.id, rewrites.reportId))
    .where(
      and(
        isNotNull(rewrites.inReplyToId),
        isNull(rewrites.withdrawnAt),
        eq(rewrites.held, false),
        eq(savedReports.visibility, 'public'),
      ),
    )
    .orderBy(desc(rewrites.createdAt))
    .limit(Math.max(limit * 4, 16));
  if (!replies.length) return [];

  const reportIds = [...new Set(replies.map((r) => r.reportId))];
  const titleByReport = new Map(replies.map((r) => [r.reportId, r.articleTitle]));
  const allRows = await db
    .select({
      id: rewrites.id,
      reportId: rewrites.reportId,
      inReplyToId: rewrites.inReplyToId,
      voice: rewrites.voice,
      createdAt: rewrites.createdAt,
    })
    .from(rewrites)
    .where(
      and(
        inArray(rewrites.reportId, reportIds),
        isNull(rewrites.withdrawnAt),
        eq(rewrites.held, false),
      ),
    );
  const byId = new Map(allRows.map((row) => [row.id, row]));
  const rootOf = (id: string): string | null => {
    let cur = byId.get(id);
    if (!cur) return null;
    const seen = new Set<string>([cur.id]);
    while (cur.inReplyToId) {
      const parent = byId.get(cur.inReplyToId);
      if (!parent || seen.has(parent.id)) break;
      seen.add(parent.id);
      cur = parent;
    }
    return cur.id;
  };

  const groups = new Map<
    string,
    {
      rootId: string;
      reportId: string;
      articleTitle: string;
      rows: typeof allRows;
      latestAt: Date;
    }
  >();
  for (const row of allRows) {
    const rId = rootOf(row.id);
    if (!rId) continue;
    const entry = groups.get(rId) ?? {
      rootId: rId,
      reportId: row.reportId,
      articleTitle: titleByReport.get(row.reportId) ?? '',
      rows: [],
      latestAt: row.createdAt,
    };
    entry.rows.push(row);
    if (row.createdAt.getTime() > entry.latestAt.getTime()) entry.latestAt = row.createdAt;
    groups.set(rId, entry);
  }

  return [...groups.values()]
    .filter((g) => g.rows.length >= 2)
    .sort((a, b) => b.latestAt.getTime() - a.latestAt.getTime())
    .slice(0, limit)
    .map((g) => {
      const chronological = [...g.rows].sort(
        (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
      );
      return {
        rootId: g.rootId,
        reportId: g.reportId,
        articleTitle: g.articleTitle,
        voices: chronological.map((r) => r.voice as Voice),
        turns: chronological.length,
        latestAt: g.latestAt,
      };
    });
}

export interface ProfileTrackRecord {
  readings: number;
  claims: number;
  claimsBySupport: Record<ClaimSupport, number>;
  figures: number;
  figuresWithoutSource: number;
  pollsWithoutSample: number;
  oneSided: number;
  missingResponse: number;
  topTechniques: { technique: TechniqueId; count: number }[];
}

/**
 * Pure aggregation of factual report metrics across a profile's examined
 * articles. Never invents a rating or bias score.
 */
export function computeTrackRecord(reports: ReadonlyArray<Report>): ProfileTrackRecord | null {
  if (reports.length === 0) return null;
  const claimsBySupport: Record<ClaimSupport, number> = {
    data: 0,
    citation: 0,
    quoted_view: 0,
    none: 0,
  };
  let claims = 0;
  let figures = 0;
  let figuresWithoutSource = 0;
  let pollsWithoutSample = 0;
  let oneSided = 0;
  let missingResponse = 0;
  const techniques = new Map<TechniqueId, number>();

  for (const report of reports) {
    for (const claim of report.claims ?? []) {
      claims++;
      if (claim.support in claimsBySupport) claimsBySupport[claim.support]++;
    }
    const metrics = report.metrics;
    if (metrics) {
      figures += metrics.figures ?? 0;
      figuresWithoutSource += metrics.figuresWithoutSource ?? 0;
      pollsWithoutSample += metrics.pollsWithoutSample ?? 0;
      if (metrics.oneSided) oneSided++;
      if (metrics.missingResponse) missingResponse++;
    }
    for (const detection of report.detections ?? []) {
      if (!isTechniqueId(detection.technique)) continue;
      techniques.set(detection.technique, (techniques.get(detection.technique) ?? 0) + 1);
    }
  }

  const topTechniques = [...techniques.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([technique, count]) => ({ technique, count }));

  return {
    readings: reports.length,
    claims,
    claimsBySupport,
    figures,
    figuresWithoutSource,
    pollsWithoutSample,
    oneSided,
    missingResponse,
    topTechniques,
  };
}

/** Aggregate factual report counts from all public readings tied to a profile. */
export async function profileTrackRecord(db: Db, qid: string): Promise<ProfileTrackRecord | null> {
  if (!PROFILE_ID.test(qid)) return null;
  const rows = await db
    .selectDistinct({ reportId: savedReports.id, result: savedReports.result })
    .from(profileLinks)
    .innerJoin(savedReports, eq(savedReports.id, profileLinks.reportId))
    .where(
      and(
        eq(profileLinks.qid, qid),
        inArray(profileLinks.relation, ['author', 'outlet']),
        eq(savedReports.visibility, 'public'),
      ),
    )
    .limit(200);
  const reports = rows
    .map((row) => (row.result as { report?: Report } | null)?.report)
    .filter((report): report is Report => !!report);
  return computeTrackRecord(reports);
}
