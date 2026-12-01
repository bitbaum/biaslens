/**
 * What a person or outlet has published, gathered from public catalogues.
 * Three shelves that must never be mixed:
 *
 *  - `written`: works a catalogue attributes to them as author (Wikidata's
 *    "author" statement, Open Library's author record, their own YouTube
 *    channel). Each line links to the record that says so.
 *  - `channels`: where they publish or are recorded, from an identifier on
 *    their Wikidata item (website, X account, C-SPAN, IMDb, TED).
 *  - `recordings`: videos and audio on the Internet Archive whose title names
 *    them as the speaker. A title is not proof: the page says they were found
 *    by title and not checked.
 *
 * No catalogue is complete, so the result never claims to be. Each source is
 * fetched on its own; one that fails is named in `failed` and the rest stand.
 */
import type { ProfileKind } from './profile';
import { normalizeName, type Fetch, type WikidataEntity } from './wikidata';
import { userAgent } from '@/lib/config/brand';

export type WorkKind = 'book' | 'lecture' | 'article' | 'video' | 'audio' | 'work';

export interface Work {
  title: string;
  kind: WorkKind;
  year: string | null;
  url: string;
  /** Who published the recording, where the catalogue says (Internet Archive). */
  by: string | null;
  source: { name: string; url: string };
}

export interface Channel {
  name: string;
  url: string;
  /** The Wikidata statement that gives this address. */
  source: string;
}

export interface Works {
  written: Work[];
  channels: Channel[];
  recordings: Work[];
  fetchedAt: string;
  /** Catalogues that could not be reached this time. */
  failed: string[];
}

const USER_AGENT = userAgent('open-source media analysis');

async function get(url: string, fetchImpl: Fetch, accept = 'application/json'): Promise<Response> {
  const response = await fetchImpl(url, {
    headers: { 'user-agent': USER_AGENT, accept },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('answered ' + response.status);
  return response;
}

const year = (value: string | undefined | null) => value?.match(/(\d{4})/)?.[1] ?? null;

function kindOf(type: string | undefined): WorkKind {
  const text = (type ?? '').toLowerCase();
  if (/lecture|speech|talk/.test(text)) return 'lecture';
  if (/article|essay|column|op-ed/.test(text)) return 'article';
  if (/film|video|episode|documentary/.test(text)) return 'video';
  if (/podcast|audio|radio/.test(text)) return 'audio';
  if (/book|literary|novel|edition|monograph/.test(text)) return 'book';
  return 'work';
}

/** Works whose Wikidata item names this entity as author. */
async function wikidataWorks(qid: string, fetchImpl: Fetch): Promise<Work[]> {
  const query = `SELECT ?w ?wLabel ?typeLabel ?date ?full WHERE { ?w wdt:P50 wd:${qid}. OPTIONAL{?w wdt:P31 ?type} OPTIONAL{?w wdt:P577 ?date} OPTIONAL{?w wdt:P953 ?full} SERVICE wikibase:label { bd:serviceParam wikibase:language "en,de,fr". } } LIMIT 200`;
  const response = await get(
    'https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(query),
    fetchImpl,
    'application/sparql-results+json',
  );
  const data = (await response.json()) as {
    results?: { bindings?: Record<string, { value: string } | undefined>[] };
  };
  const byItem = new Map<string, Work>();
  for (const row of data.results?.bindings ?? []) {
    const item = row.w?.value;
    const title = row.wLabel?.value;
    // An item without a label in any of our languages shows as its id: not a title.
    if (!item || !title || /^Q\d+$/.test(title)) continue;
    const kind = kindOf(row.typeLabel?.value);
    const known = byItem.get(item);
    if (known) {
      if (known.kind === 'work' && kind !== 'work') known.kind = kind;
      known.year ??= year(row.date?.value);
      continue;
    }
    byItem.set(item, {
      title,
      kind,
      year: year(row.date?.value),
      url: row.full?.value ?? item.replace('http://', 'https://'),
      by: null,
      source: { name: 'Wikidata', url: item.replace('http://', 'https://') },
    });
  }
  return [...byItem.values()];
}

/** Books on the author's Open Library record (the id comes from Wikidata, P648). */
async function openLibraryWorks(authorId: string, fetchImpl: Fetch): Promise<Work[]> {
  if (!/^OL\d+A$/.test(authorId)) return [];
  const response = await get(
    `https://openlibrary.org/authors/${authorId}/works.json?limit=100`,
    fetchImpl,
  );
  const data = (await response.json()) as {
    entries?: { title?: string; key?: string; first_publish_date?: string }[];
  };
  return (data.entries ?? [])
    .filter((entry) => entry.title && entry.key?.startsWith('/works/'))
    .map((entry) => ({
      title: entry.title!.trim(),
      kind: 'book' as const,
      year: year(entry.first_publish_date),
      url: 'https://openlibrary.org' + entry.key,
      by: null,
      source: { name: 'Open Library', url: `https://openlibrary.org/authors/${authorId}` },
    }));
}

const decode = (text: string) =>
  text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");

/** The newest videos on their own YouTube channel (the channel id comes from Wikidata, P2397). */
async function youtubeVideos(channelId: string, fetchImpl: Fetch): Promise<Work[]> {
  if (!/^UC[\w-]{20,24}$/.test(channelId)) return [];
  const response = await get(
    'https://www.youtube.com/feeds/videos.xml?channel_id=' + channelId,
    fetchImpl,
    'application/atom+xml',
  );
  const xml = await response.text();
  const works: Work[] = [];
  for (const entry of xml.split('<entry>').slice(1, 16)) {
    const title = entry.match(/<title>([^<]+)<\/title>/)?.[1];
    const id = entry.match(/<yt:videoId>([\w-]{6,20})<\/yt:videoId>/)?.[1];
    if (!title || !id) continue;
    works.push({
      title: decode(title).trim(),
      kind: 'video',
      year: year(entry.match(/<published>([^<]+)<\/published>/)?.[1]),
      url: 'https://www.youtube.com/watch?v=' + id,
      by: null,
      source: {
        name: 'YouTube channel',
        url: 'https://www.youtube.com/channel/' + channelId,
      },
    });
  }
  return works;
}

/**
 * Does the title put the person at the microphone ("Erika Beispiel on …",
 * "A and Erika Beispiel", "Lecture 5 Erika Beispiel"), not in the dock
 * ("… bankrolled by Erika Beispiel")? A title is all there is to go on, so
 * this keeps the plain cases and drops the rest: a missing interview is a
 * gap, a hostile video on someone's profile is a wrong.
 */
export function likelySpeaker(title: string, name: string): boolean {
  const t = ' ' + normalizeName(title) + ' ';
  const n = normalizeName(name);
  if (!n || !t.includes(' ' + n + ' ')) return false;
  if (t.startsWith(' ' + n + ' ')) return true;
  const after = /^ (on|in conversation|interview|im gesprach|uber|sur|talks?|speaks?|at|lecture) /;
  const before = / (and|und|et|with|mit|avec|vs|versus|lecture|interview with|conversation with) $/;
  const at = t.indexOf(' ' + n + ' ');
  return after.test(t.slice(at + n.length + 1)) || before.test(t.slice(0, at + 1));
}

/** Internet Archive videos and audio whose title names the person as speaker. Unreviewed. */
async function archiveRecordings(name: string, fetchImpl: Fetch): Promise<Work[]> {
  const clean = name.replace(/["\\]/g, ' ').trim();
  const params = new URLSearchParams({
    q: `title:"${clean}" AND mediatype:(movies OR audio)`,
    rows: '50',
    output: 'json',
  });
  for (const field of ['identifier', 'title', 'mediatype', 'date', 'creator'])
    params.append('fl[]', field);
  params.append('sort[]', 'downloads desc');
  const response = await get('https://archive.org/advancedsearch.php?' + params, fetchImpl);
  const data = (await response.json()) as {
    response?: {
      docs?: {
        identifier?: string;
        title?: string;
        mediatype?: string;
        date?: string;
        creator?: string | string[];
      }[];
    };
  };
  // One broadcast is often archived once per airing ("… : CSPAN : January 3, 2020 …").
  const programmes = new Set<string>();
  return (data.response?.docs ?? [])
    .filter(
      (doc) =>
        doc.identifier &&
        typeof doc.title === 'string' &&
        // The search is fuzzy, and most titles naming someone are about them.
        likelySpeaker(doc.title, clean),
    )
    .filter((doc) => {
      const programme = normalizeName(doc.title!.split(' : ')[0]!);
      if (programmes.has(programme)) return false;
      programmes.add(programme);
      return true;
    })
    .map((doc) => ({
      title: doc.title!.split(' : ')[0]!.trim().slice(0, 200),
      kind: doc.mediatype === 'audio' ? ('audio' as const) : ('video' as const),
      year: year(doc.date),
      url: 'https://archive.org/details/' + encodeURIComponent(doc.identifier!),
      by: (Array.isArray(doc.creator) ? doc.creator[0] : doc.creator)?.slice(0, 80) ?? null,
      source: { name: 'Internet Archive', url: 'https://archive.org' },
    }));
}

/** Identifier → address. Only identifiers whose address format is stable and public. */
const CHANNELS: { property: string; name: string; url: (id: string) => string | null }[] = [
  { property: 'P856', name: 'Website', url: (id) => (/^https?:\/\//.test(id) ? id : null) },
  { property: 'P1019', name: 'Feed', url: (id) => (/^https?:\/\//.test(id) ? id : null) },
  {
    property: 'P2397',
    name: 'YouTube',
    url: (id) => (/^UC[\w-]{20,24}$/.test(id) ? 'https://www.youtube.com/channel/' + id : null),
  },
  {
    property: 'P2002',
    name: 'X',
    url: (id) => (/^\w{1,15}$/.test(id) ? 'https://x.com/' + id : null),
  },
  {
    property: 'P2190',
    name: 'C-SPAN appearances',
    url: (id) => (/^\d+$/.test(id) ? 'https://www.c-span.org/person/?' + id : null),
  },
  {
    property: 'P2611',
    name: 'TED talks',
    url: (id) => (/^[\w-]+$/.test(id) ? 'https://www.ted.com/speakers/' + id : null),
  },
  {
    property: 'P345',
    name: 'IMDb (film and television appearances)',
    url: (id) => (/^nm\d+$/.test(id) ? `https://www.imdb.com/name/${id}/` : null),
  },
  {
    property: 'P648',
    name: 'Open Library',
    url: (id) => (/^OL\d+A$/.test(id) ? 'https://openlibrary.org/authors/' + id : null),
  },
];

export function channelsOf(entity: Pick<WikidataEntity, 'ids' | 'url'>): Channel[] {
  const channels: Channel[] = [];
  for (const channel of CHANNELS) {
    const url = (entity.ids[channel.property] ?? []).map(channel.url).find(Boolean);
    if (url)
      channels.push({ name: channel.name, url, source: `${entity.url}#${channel.property}` });
  }
  return channels;
}

/** One list from several catalogues: the same title is one work, first source wins. */
export function mergeWorks(lists: Work[][]): Work[] {
  const seen = new Map<string, Work>();
  for (const work of lists.flat()) {
    const key =
      normalizeName(work.title).replace(/^(the|a|an|der|die|das|le|la|les) /, '') ||
      work.title.toLowerCase();
    const known = seen.get(key);
    if (!known) seen.set(key, { ...work });
    else known.year ??= work.year;
  }
  return [...seen.values()].sort(
    (a, b) => (b.year ?? '0').localeCompare(a.year ?? '0') || a.title.localeCompare(b.title),
  );
}

export async function fetchWorks(
  entity: Pick<WikidataEntity, 'qid' | 'label' | 'ids' | 'url'>,
  kind: ProfileKind,
  fetchImpl: Fetch = globalThis.fetch,
): Promise<Works> {
  const failed: string[] = [];
  const attempt = async (name: string, run: () => Promise<Work[]>): Promise<Work[]> => {
    try {
      return await run();
    } catch {
      failed.push(name);
      return [];
    }
  };
  const openLibrary = entity.ids.P648?.[0];
  const youtube = entity.ids.P2397?.[0];
  const [wikidata, books, videos, recordings] = await Promise.all([
    attempt('Wikidata', () => wikidataWorks(entity.qid, fetchImpl)),
    openLibrary
      ? attempt('Open Library', () => openLibraryWorks(openLibrary, fetchImpl))
      : Promise.resolve([]),
    youtube ? attempt('YouTube', () => youtubeVideos(youtube, fetchImpl)) : Promise.resolve([]),
    // A person's name in a title is a usable signal; an outlet's ("Republik") is not.
    kind === 'person'
      ? attempt('Internet Archive', () => archiveRecordings(entity.label, fetchImpl))
      : Promise.resolve([]),
  ]);
  return {
    written: mergeWorks([wikidata, books, videos]).slice(0, 60),
    channels: channelsOf(entity),
    recordings: recordings.slice(0, 12),
    fetchedAt: new Date().toISOString(),
    failed,
  };
}
