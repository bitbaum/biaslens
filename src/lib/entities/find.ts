/**
 * Finding a profile by name, for a reader who wants to open or add one.
 *
 * The rule that keeps a page from being made about the wrong person, or about
 * someone private: a profile is offered only for a Wikidata item that is a
 * person or a media outlet AND has a Wikipedia article, which is the public
 * record's own test of a public role. Several matches are all shown with what
 * tells them apart; the reader picks, the code never guesses.
 */
import { commonsImage, type ProfileImage } from './commons';
import { HUMAN, MEDIA_TYPES, MEDIA_WORDS } from './profile';
import {
  getEntities,
  normalizeName,
  searchEntities,
  yearOfDeath,
  type Fetch,
  type WikidataEntity,
} from './wikidata';

export interface FoundProfile {
  qid: string;
  label: string;
  description: string | null;
  kind: 'person' | 'outlet';
  /** The name typed is this item's name or one of its other names, not only a partial match. */
  exact: boolean;
  died: string | null;
  image: ProfileImage | null;
  wikidataUrl: string;
  wikipediaUrl: string;
}

export interface NotOffered {
  qid: string;
  label: string;
  description: string | null;
  /** no_article: no Wikipedia article (the public record does not show a public role). other_kind: not a person or an outlet (companies and countries come later). */
  reason: 'no_article' | 'other_kind';
}

export type FindResult =
  { status: 'ok'; found: FoundProfile[]; notOffered: NotOffered[] } | { status: 'lookup_failed' };

export function kindOf(
  entity: Pick<WikidataEntity, 'claims' | 'description'>,
): 'person' | 'outlet' | null {
  const types = entity.claims.P31 ?? [];
  if (types.includes(HUMAN)) return 'person';
  if (types.some((type) => MEDIA_TYPES.has(type))) return 'outlet';
  if (MEDIA_WORDS.test(entity.description ?? '')) return 'outlet';
  return null;
}

/** One item checked against the rule: offered as a profile, or not, and why. */
export function offer(entity: WikidataEntity, typed: string): FoundProfile | NotOffered {
  const kind = kindOf(entity);
  const base = { qid: entity.qid, label: entity.label, description: entity.description };
  if (!kind) return { ...base, reason: 'other_kind' };
  if (!entity.wikipedia) return { ...base, reason: 'no_article' };
  return {
    ...base,
    kind,
    exact: normalizeName(entity.label) === normalizeName(typed),
    died: yearOfDeath(entity),
    image: commonsImage(
      entity.ids.P18?.[0] ?? (kind === 'outlet' ? entity.ids.P154?.[0] : undefined),
      160,
    ),
    wikidataUrl: entity.url,
    wikipediaUrl: entity.wikipedia.url,
  };
}

export async function findProfiles(
  name: string,
  language: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<FindResult> {
  try {
    const typed = name.trim().replace(/\s+/g, ' ');
    const candidates = await searchEntities(typed, language, fetchImpl);
    if (!candidates.length) return { status: 'ok', found: [], notOffered: [] };
    const entities = await getEntities(
      candidates.map((candidate) => candidate.qid),
      language,
      fetchImpl,
    );
    // Search order is Wikidata's relevance; an exact name comes first.
    const exactNames = new Set(
      candidates
        .filter(
          (candidate) =>
            normalizeName(candidate.label) === normalizeName(typed) ||
            (candidate.matched !== undefined &&
              normalizeName(candidate.matched) === normalizeName(typed)),
        )
        .map((candidate) => candidate.qid),
    );
    const order = new Map(candidates.map((candidate, index) => [candidate.qid, index]));
    const found: FoundProfile[] = [];
    const notOffered: NotOffered[] = [];
    for (const entity of entities) {
      const result = offer(entity, typed);
      if ('reason' in result) notOffered.push(result);
      else found.push({ ...result, exact: result.exact || exactNames.has(entity.qid) });
    }
    found.sort(
      (a, b) =>
        Number(b.exact) - Number(a.exact) || (order.get(a.qid) ?? 99) - (order.get(b.qid) ?? 99),
    );
    return { status: 'ok', found, notOffered };
  } catch {
    return { status: 'lookup_failed' };
  }
}
