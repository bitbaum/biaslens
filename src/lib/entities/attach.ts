/**
 * Where profiles come from. A profile is created the moment BiasLens meets
 * someone: the author and outlet of an examined article, and anyone a reader
 * asks it to simulate. Resolution stays as conservative as the profile sheet:
 * only a name that resolves to exactly one public record gets a page.
 *
 * All of this runs after the reader has their answer; a failed lookup costs
 * nothing but the tie, and the next reading tries again.
 */
import { and, eq } from 'drizzle-orm';

import { cleanByline } from '@/lib/analysis/byline';
import type { ReportResult } from '@/lib/analysis/run';
import { recordCitedPositions } from '@/lib/claims/voice';
import type { Voice } from '@/lib/config/rewrite-modes';
import { stylePreset } from '@/lib/config/style-presets';
import { savedReports } from '@/lib/db/schema';
import type { Db } from '@/lib/reports/store';

import { resolveProfile } from './profile';
import {
  QID,
  ensureProfile,
  getProfile,
  linkProfile,
  reportHasProfiles,
  saveProfileData,
  type Relation,
  type StoredProfile,
} from './store';
import { getEntities, type Fetch } from './wikidata';
import { fetchWorks } from './works';

const REFRESH_AFTER_MS = 7 * 24 * 60 * 60_000;
const RETRY_AFTER_MS = 60 * 60_000;

async function attachByName(
  db: Db,
  input: {
    name: string;
    role: 'author' | 'outlet';
    context: string | null;
    relation: Relation;
    reportId: string;
    rewriteId?: string | null;
  },
  fetchImpl: Fetch,
): Promise<string | null> {
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 120) return null;
  const result = await resolveProfile(
    { name, role: input.role, context: input.context, language: 'en' },
    fetchImpl,
  );
  if (result.status !== 'found') return null;
  const { profile } = result;
  // An author must be a person and an outlet an organisation, whatever the name matched.
  if ((input.role === 'author') !== (profile.kind === 'person')) return null;
  await ensureProfile(db, {
    qid: profile.qid,
    kind: profile.kind,
    label: profile.label,
    description: profile.description,
  });
  await linkProfile(db, {
    qid: profile.qid,
    relation: input.relation,
    reportId: input.reportId,
    rewriteId: input.rewriteId,
  });
  return profile.qid;
}

/** The author(s) and outlet of a saved reading get a profile and the reading on it. */
export async function attachReportProfiles(
  db: Db,
  reportId: string,
  result: Pick<ReportResult, 'report'> & { origin?: ReportResult['origin'] },
  fetchImpl: Fetch = globalThis.fetch,
): Promise<string[]> {
  const { authors, publication } = cleanByline(result.report.byline);
  const attached: string[] = [];
  // Tied before (a reading served from the cache): nothing to look up again.
  if (await reportHasProfiles(db, reportId)) return attached;
  let outletQid: string | null = null;
  const authorQids: string[] = [];
  if (publication) {
    outletQid = await attachByName(
      db,
      { name: publication, role: 'outlet', context: null, relation: 'outlet', reportId },
      fetchImpl,
    ).catch(() => null);
    if (outletQid) attached.push(outletQid);
  }
  for (const author of authors.slice(0, 2)) {
    const qid = await attachByName(
      db,
      { name: author, role: 'author', context: publication, relation: 'author', reportId },
      fetchImpl,
    ).catch(() => null);
    if (qid) {
      attached.push(qid);
      authorQids.push(qid);
    }
  }
  // Only public readings (with a source URL, never unlisted pasted texts) feed cited positions.
  if (attached.length > 0) {
    const [row] = await db
      .select({ visibility: savedReports.visibility, url: savedReports.url })
      .from(savedReports)
      .where(and(eq(savedReports.id, reportId), eq(savedReports.visibility, 'public')))
      .limit(1)
      .catch(() => []);
    if (row) {
      const sourceUrl = result.origin?.url ?? row.url ?? null;
      const sourceTitle = result.report.title;
      const authorClaims = (result.report.claims ?? [])
        .filter((claim) => claim.speaker === 'author')
        .slice(0, 3)
        .map((claim) => ({
          text: claim.text,
          sourceUrl,
          sourceTitle,
          passage: claim.quote?.text ?? null,
        }));
      for (const qid of authorQids) {
        await recordCitedPositions(db, qid, authorClaims).catch(() => 0);
      }
      if (outletQid && result.report.centralClaim?.text) {
        await recordCitedPositions(db, outletQid, [
          {
            text: result.report.centralClaim.text,
            sourceUrl,
            sourceTitle,
            passage: result.report.centralClaim.quote?.text ?? null,
          },
        ]).catch(() => 0);
      }
    }
  }
  return attached;
}

/** A labelled simulation goes on the profile of whoever it simulates. */
export async function attachSimulation(
  db: Db,
  input: {
    voice: Voice;
    personDescription: string | null;
    reportId: string;
    rewriteId: string;
  },
  fetchImpl: Fetch = globalThis.fetch,
): Promise<string | null> {
  const { voice } = input;
  if (voice.kind === 'person' && voice.qid) {
    // The route has already checked this item: a public figure with a public voice.
    await ensureProfile(db, {
      qid: voice.qid,
      kind: 'person',
      label: voice.name,
      description: input.personDescription,
    });
    await linkProfile(db, {
      qid: voice.qid,
      relation: 'simulated',
      reportId: input.reportId,
      rewriteId: input.rewriteId,
    });
    return voice.qid;
  }
  if (voice.kind === 'outlet') {
    const preset = voice.outlet ? stylePreset(voice.outlet) : null;
    const name = preset?.name ?? voice.name?.trim() ?? null;
    if (voice.qid && QID.test(voice.qid) && name) {
      await ensureProfile(db, {
        qid: voice.qid,
        kind: 'outlet',
        label: name,
        description: voice.description ?? null,
      });
      await linkProfile(db, {
        qid: voice.qid,
        relation: 'simulated',
        reportId: input.reportId,
        rewriteId: input.rewriteId,
      });
      return voice.qid;
    }
    if (!name) return null;
    return attachByName(
      db,
      {
        name,
        role: 'outlet',
        context: null,
        relation: 'simulated',
        reportId: input.reportId,
        rewriteId: input.rewriteId,
      },
      fetchImpl,
    ).catch(() => null);
  }
  return null;
}

/**
 * The profile with its public record and works, fetched when missing or a
 * week old. A source that cannot be reached leaves what was stored before.
 */
export async function loadFreshProfile(
  db: Db,
  qid: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<StoredProfile | null> {
  const stored = await getProfile(db, qid);
  if (!stored) return null;
  // A profile that did not start on Wikidata has nothing there to read again.
  if (stored.origin !== 'wikidata' || !QID.test(stored.qid)) return stored;
  // A catalogue that was down is asked again after an hour, not a week.
  const complete = stored.record && stored.works && !stored.works.failed.length;
  // A profile still named by its bare id is read again at once.
  const fresh =
    !QID.test(stored.label) &&
    stored.fetchedAt &&
    Date.now() - stored.fetchedAt.getTime() < (complete ? REFRESH_AFTER_MS : RETRY_AFTER_MS);
  if (fresh) return stored;
  try {
    const [resolved, entities] = await Promise.all([
      resolveProfile(
        {
          name: stored.label,
          role: 'voice',
          context: null,
          language: 'en',
          qid,
          kind: stored.kind,
        },
        fetchImpl,
      ),
      getEntities([qid], 'en', fetchImpl),
    ]);
    const record = resolved.status === 'found' ? resolved.profile : null;
    const entity = entities[0];
    const works = entity ? await fetchWorks(entity, stored.kind, fetchImpl) : null;
    if (record || works) await saveProfileData(db, qid, { record, works });
    return (await getProfile(db, qid)) ?? stored;
  } catch {
    return stored;
  }
}
