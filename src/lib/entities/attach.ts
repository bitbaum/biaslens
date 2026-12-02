/**
 * Where profiles come from. A profile is created the moment BiasLens meets
 * someone: the author and outlet of an examined article, and anyone a reader
 * asks it to simulate. Resolution stays as conservative as the profile sheet:
 * only a name that resolves to exactly one public record gets a page.
 *
 * All of this runs after the reader has their answer; a failed lookup costs
 * nothing but the tie, and the next reading tries again.
 */
import { cleanByline } from '@/lib/analysis/byline';
import type { ReportResult } from '@/lib/analysis/run';
import type { Voice } from '@/lib/config/rewrite-modes';
import { stylePreset } from '@/lib/config/style-presets';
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
  result: Pick<ReportResult, 'report'>,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<string[]> {
  const { authors, publication } = cleanByline(result.report.byline);
  const attached: string[] = [];
  // Tied before (a reading served from the cache): nothing to look up again.
  if (await reportHasProfiles(db, reportId)) return attached;
  const add = (qid: string | null) => {
    if (qid) attached.push(qid);
  };
  if (publication) {
    add(
      await attachByName(
        db,
        { name: publication, role: 'outlet', context: null, relation: 'outlet', reportId },
        fetchImpl,
      ).catch(() => null),
    );
  }
  for (const author of authors.slice(0, 2)) {
    add(
      await attachByName(
        db,
        { name: author, role: 'author', context: publication, relation: 'author', reportId },
        fetchImpl,
      ).catch(() => null),
    );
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
    const preset = stylePreset(voice.outlet);
    if (!preset) return null;
    return attachByName(
      db,
      {
        name: preset.name,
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
