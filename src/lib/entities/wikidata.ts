/**
 * Wikidata: public, structured, CC0 facts about people and organisations,
 * each traceable to an item page. Used to check that a person may be
 * simulated (a public figure with a public body of work) and for profiles.
 *
 * Every function takes `fetch` so tests run without the network. Requests
 * carry a descriptive User-Agent, as the Wikimedia API policy asks.
 */
import { userAgent } from '@/lib/config/brand';
const API = 'https://www.wikidata.org/w/api.php';
const USER_AGENT = userAgent('open-source media analysis');

export type Fetch = typeof globalThis.fetch;

/** Occupations that make someone's public writing or speech fair game for a labelled simulation. */
export const PUBLIC_VOICE_OCCUPATIONS: Record<string, string> = {
  Q1930187: 'journalist',
  Q36180: 'writer',
  Q82955: 'politician',
  Q1086863: 'columnist',
  Q1607826: 'editor',
  Q589298: 'editor-in-chief',
  Q2516866: 'publisher',
  Q11774202: 'essayist',
  Q1238570: 'political scientist',
  Q188094: 'economist',
  Q4964182: 'philosopher',
  Q201788: 'historian',
  Q131524: 'entrepreneur',
  Q2526255: 'film director',
  Q947873: 'television presenter',
};

export interface WikidataCandidate {
  qid: string;
  label: string;
  description: string | null;
  /** The text the search matched (a label or an alias). */
  matched?: string;
}

export interface WikidataEntity {
  qid: string;
  label: string;
  description: string | null;
  /** Item ids per property, e.g. { P106: ['Q1930187'] }. */
  claims: Record<string, string[]>;
  /** Time values per property (P569 born, P571 founded), as ISO-like strings. */
  times: Record<string, string[]>;
  /** Plain values per property: external ids and addresses (P856 website, P2002 X name). */
  ids: Record<string, string[]>;
  wikipedia: { language: string; title: string; url: string } | null;
  sitelinkCount: number;
  url: string;
}

async function getJson(url: string, fetchImpl: Fetch): Promise<unknown> {
  const response = await fetchImpl(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Wikidata answered ' + response.status);
  return response.json();
}

/**
 * Wikidata's code for a label that is the same in every language. A name
 * like "Douglas Adams" is kept there alone, with no English, German or French
 * label; without it the item reads as "Q42" and never matches its own name.
 */
const MULTILINGUAL = 'mul';

function wikiLanguages(language: string): string[] {
  const base = language.slice(0, 2);
  return [...new Set([base, 'en', 'de', 'fr'])];
}

export async function searchEntities(
  name: string,
  language: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<WikidataCandidate[]> {
  const url =
    API +
    '?action=wbsearchentities&format=json&type=item&limit=7&origin=*' +
    '&language=' +
    encodeURIComponent(language.slice(0, 2)) +
    '&uselang=' +
    encodeURIComponent(language.slice(0, 2)) +
    '&search=' +
    encodeURIComponent(name);
  const data = (await getJson(url, fetchImpl)) as {
    search?: { id: string; label?: string; description?: string; match?: { text?: string } }[];
  };
  return (data.search ?? []).map((item) => ({
    qid: item.id,
    label: item.label ?? item.id,
    description: item.description ?? null,
    matched: item.match?.text,
  }));
}

type RawClaim = {
  mainsnak?: { datavalue?: { value?: { id?: string; time?: string } | string } };
  rank?: string;
};

export async function getEntities(
  qids: string[],
  language: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<WikidataEntity[]> {
  const ids = qids.filter((qid) => /^Q\d+$/.test(qid)).slice(0, 50);
  if (!ids.length) return [];
  const languages = wikiLanguages(language);
  const url =
    API +
    '?action=wbgetentities&format=json&origin=*&props=labels|descriptions|claims|sitelinks/urls' +
    '&languages=' +
    [...languages, MULTILINGUAL].join('|') +
    '&ids=' +
    ids.join('|');
  const data = (await getJson(url, fetchImpl)) as {
    entities?: Record<
      string,
      {
        id: string;
        labels?: Record<string, { value: string }>;
        descriptions?: Record<string, { value: string }>;
        claims?: Record<string, RawClaim[]>;
        sitelinks?: Record<string, { title: string; url?: string }>;
      }
    >;
  };
  const entities = Object.values(data.entities ?? {}).filter((entity) => entity.id);
  // An item with no name in these languages (nor the multilingual one) is
  // asked again for its name in any language, so no page shows a bare id.
  const unnamed = entities.filter(
    (entity) => ![...languages, MULTILINGUAL].some((code) => entity.labels?.[code]?.value),
  );
  const anyName = new Map<string, string>();
  if (unnamed.length) {
    const more = (await getJson(
      API +
        '?action=wbgetentities&format=json&origin=*&props=labels&ids=' +
        unnamed.map((entity) => entity.id).join('|'),
      fetchImpl,
    ).catch(() => ({}))) as {
      entities?: Record<string, { labels?: Record<string, { value: string }> }>;
    };
    for (const entity of unnamed) {
      const labels = more.entities?.[entity.id]?.labels ?? {};
      const name =
        ['en', 'de', 'fr', 'ru', 'it', 'es'].map((code) => labels[code]?.value).find(Boolean) ??
        Object.values(labels)[0]?.value;
      if (name) anyName.set(entity.id, name);
    }
  }
  return entities.map((entity) => {
    const pick = (map?: Record<string, { value: string }>) =>
      [...languages, MULTILINGUAL].map((code) => map?.[code]?.value).find(Boolean) ?? null;
    const claims: Record<string, string[]> = {};
    const times: Record<string, string[]> = {};
    const ids: Record<string, string[]> = {};
    for (const [property, list] of Object.entries(entity.claims ?? {})) {
      for (const claim of list) {
        if (claim.rank === 'deprecated') continue;
        const value = claim.mainsnak?.datavalue?.value;
        if (value && typeof value === 'object' && value.id)
          (claims[property] ??= []).push(value.id);
        if (value && typeof value === 'object' && value.time)
          (times[property] ??= []).push(value.time);
        if (typeof value === 'string' && value.length <= 300) (ids[property] ??= []).push(value);
      }
    }
    const sitelinks = entity.sitelinks ?? {};
    const wiki = languages
      .map((code) => ({ code, link: sitelinks[code + 'wiki'] }))
      .find((item) => item.link);
    return {
      qid: entity.id,
      label: pick(entity.labels) ?? anyName.get(entity.id) ?? entity.id,
      description: pick(entity.descriptions),
      claims,
      times,
      ids,
      wikipedia: wiki
        ? {
            language: wiki.code,
            title: wiki.link!.title,
            url:
              wiki.link!.url ??
              `https://${wiki.code}.wikipedia.org/wiki/${encodeURIComponent(wiki.link!.title.replace(/ /g, '_'))}`,
          }
        : null,
      sitelinkCount: Object.keys(sitelinks).filter((key) => key.endsWith('wiki')).length,
      url: 'https://www.wikidata.org/wiki/' + entity.id,
    };
  });
}

/** The year a person died, by Wikidata's date of death, or null. */
export function yearOfDeath(entity: Pick<WikidataEntity, 'times'>): string | null {
  return entity.times.P570?.[0]?.match(/^[+-]?0*(\d{1,4})/)?.[1] ?? null;
}

export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type PublicFigureCheck =
  | {
      ok: true;
      qid: string;
      label: string;
      description: string | null;
      url: string;
      occupations: string[];
      /** Year of death from Wikidata (P570), or null for the living. */
      died: string | null;
    }
  | {
      ok: false;
      reason: 'not_found' | 'not_public_voice' | 'ambiguous' | 'lookup_failed';
      candidates?: WikidataCandidate[];
    };

/**
 * Is this name a public figure whose public work may be simulated? Requires a
 * Wikidata item whose label matches the name, a Wikipedia article, and an
 * occupation with a public voice. Two matching people → ambiguous: ask, never guess.
 */
export async function checkPublicFigure(
  name: string,
  language: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<PublicFigureCheck> {
  try {
    const wanted = normalizeName(name);
    const candidates = (await searchEntities(name, language, fetchImpl)).filter(
      (candidate) =>
        normalizeName(candidate.label) === wanted ||
        (candidate.matched !== undefined && normalizeName(candidate.matched) === wanted),
    );
    if (!candidates.length) return { ok: false, reason: 'not_found' };
    const entities = await getEntities(
      candidates.map((candidate) => candidate.qid),
      language,
      fetchImpl,
    );
    const qualifying = entities.filter(
      (entity) =>
        entity.wikipedia &&
        (entity.claims.P106 ?? []).some((occupation) => occupation in PUBLIC_VOICE_OCCUPATIONS),
    );
    if (!qualifying.length) return { ok: false, reason: 'not_public_voice', candidates };
    if (qualifying.length > 1) {
      return {
        ok: false,
        reason: 'ambiguous',
        candidates: qualifying.map((entity) => ({
          qid: entity.qid,
          label: entity.label,
          description: entity.description,
        })),
      };
    }
    const entity = qualifying[0]!;
    return {
      ok: true,
      qid: entity.qid,
      label: entity.label,
      description: entity.description,
      url: entity.url,
      died: yearOfDeath(entity),
      occupations: (entity.claims.P106 ?? [])
        .map((occupation) => PUBLIC_VOICE_OCCUPATIONS[occupation])
        .filter((occupation): occupation is string => !!occupation),
    };
  } catch {
    return { ok: false, reason: 'lookup_failed' };
  }
}

/** What a person founded, runs, chairs, sits on the board of or owns: read from those items' statements. */
export interface PersonTies {
  founded: string[];
  leads: string[];
  chairs: string[];
  board: string[];
  owns: string[];
}

const TIE_PROPERTIES: Record<keyof PersonTies, string> = {
  founded: 'P112',
  leads: 'P169',
  chairs: 'P488',
  board: 'P3320',
  owns: 'P127',
};

const tiesCache = new Map<string, { at: number; ties: PersonTies }>();
const TIES_TTL_MS = 24 * 60 * 60_000;

/**
 * The organisations whose own Wikidata statements name this person as
 * founder, chief executive, chair, board member or owner. Wikidata records
 * these on the organisation, so one search finds the items (`haswbstatement`)
 * and their statements say which tie it is. Empty on any failure.
 */
export async function personTies(
  qid: string,
  language: string,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<PersonTies> {
  const empty: PersonTies = { founded: [], leads: [], chairs: [], board: [], owns: [] };
  if (!/^Q\d+$/.test(qid)) return empty;
  const hit = tiesCache.get(qid + language);
  if (hit && Date.now() - hit.at < TIES_TTL_MS) return hit.ties;
  try {
    const search = Object.values(TIE_PROPERTIES)
      .map((property) => `${property}=${qid}`)
      .join('|');
    const data = (await getJson(
      API +
        '?action=query&list=search&format=json&origin=*&srlimit=20&srnamespace=0&srsearch=' +
        encodeURIComponent('haswbstatement:' + search),
      fetchImpl,
    )) as { query?: { search?: { title: string }[] } };
    const ids = (data.query?.search ?? [])
      .map((item) => item.title)
      .filter((title) => /^Q\d+$/.test(title));
    if (!ids.length) return empty;
    const entities = await getEntities(ids, language, fetchImpl);
    const ties: PersonTies = { founded: [], leads: [], chairs: [], board: [], owns: [] };
    for (const entity of entities) {
      for (const [tie, property] of Object.entries(TIE_PROPERTIES) as [
        keyof PersonTies,
        string,
      ][]) {
        if ((entity.claims[property] ?? []).includes(qid) && !/^Q\d+$/.test(entity.label))
          ties[tie].push(entity.label);
      }
    }
    tiesCache.set(qid + language, { at: Date.now(), ties });
    return ties;
  } catch {
    return empty;
  }
}

/** The ties as lines for a person's card, each with what it rests on. */
export function tiesLines(ties: PersonTies): string[] {
  const line = (words: string, names: string[]) =>
    names.length ? [`${words} (Wikidata): ${names.slice(0, 6).join(', ')}`] : [];
  return [
    ...line('Founded or co-founded', ties.founded),
    ...line('Chief executive of', ties.leads),
    ...line('Chairs', ties.chairs),
    ...line('On the board of', ties.board),
    ...line('Owns', ties.owns),
  ];
}
