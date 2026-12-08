import { validateFetchTarget } from '@bitbaum/ai-kit/web';

import { parseFeed, type WireItem } from './parse';
import { userAgent } from '@/lib/config/brand';
import type { OutputLanguage } from '@/lib/config/languages';

export interface WireSource {
  name: string;
  url: string;
  place: string;
  language: OutputLanguage;
}

/** Public wires read on the server, tagged by place and language for reader personalization. */
export const WIRE_SOURCES: readonly WireSource[] = [
  { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/rss.xml', place: 'GB', language: 'en' },
  { name: 'NPR', url: 'https://feeds.npr.org/1001/rss.xml', place: 'US', language: 'en' },
  {
    name: 'Al Jazeera',
    url: 'https://www.aljazeera.com/xml/rss/all.xml',
    place: 'WORLD',
    language: 'en',
  },
  {
    name: 'The Guardian',
    url: 'https://www.theguardian.com/world/rss',
    place: 'GB',
    language: 'en',
  },
  { name: 'SRF News', url: 'https://www.srf.ch/news/bnf/rss/1890', place: 'CH', language: 'de' },
  { name: 'RTS Info', url: 'https://www.rts.ch/info/?format=rss/all', place: 'CH', language: 'fr' },
  { name: 'DW', url: 'https://rss.dw.com/rdf/rss-en-all', place: 'DE', language: 'en' },
  {
    name: 'Tagesschau',
    url: 'https://www.tagesschau.de/infoservices/alle-meldungen-100~rss2.xml',
    place: 'DE',
    language: 'de',
  },
  { name: 'France 24', url: 'https://www.france24.com/fr/rss', place: 'FR', language: 'fr' },
  { name: 'The Hill', url: 'https://thehill.com/news/feed/', place: 'US', language: 'en' },
  { name: 'Meduza', url: 'https://meduza.io/rss/all', place: 'RU', language: 'ru' },
  {
    name: 'BBC Russian',
    url: 'https://feeds.bbci.co.uk/russian/rss.xml',
    place: 'RU',
    language: 'ru',
  },
  {
    name: 'Kommersant',
    url: 'https://www.kommersant.ru/RSS/news.xml',
    place: 'RU',
    language: 'ru',
  },
] as const;

const PER_SOURCE = 4;
const SHOWN = 18;
const MAX_EXTRA_FEEDS = 6;

export type WireFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export type WireLoad = {
  items: WireItem[];
  failed: string[];
};

export interface WireOptions {
  extraFeeds?: string[];
  places?: string[];
  languages?: string[];
  validate?: (url: string) => Promise<{ ok: boolean }>;
}

interface FetchEntry {
  name: string;
  url: string;
  place?: string;
  language?: OutputLanguage;
  custom?: boolean;
}

function sourceNameFromUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '');
  } catch {
    return rawUrl;
  }
}

export async function loadWire(
  fetcher: WireFetcher = defaultFetcher,
  options: WireOptions = {},
): Promise<WireLoad> {
  const validate = options.validate ?? validateFetchTarget;
  const builtinUrls = new Set(WIRE_SOURCES.map((s) => s.url));
  const rawExtras = [...new Set((options.extraFeeds ?? []).map((u) => u.trim()).filter(Boolean))]
    .filter((u) => !builtinUrls.has(u))
    .slice(0, MAX_EXTRA_FEEDS);

  const customVerdicts = await Promise.all(
    rawExtras.map(async (url) => {
      try {
        const verdict = await validate(url);
        return verdict.ok ? url : null;
      } catch {
        return null;
      }
    }),
  );

  const entries: FetchEntry[] = [
    ...WIRE_SOURCES.map((s) => ({ ...s })),
    ...customVerdicts
      .filter((u): u is string => u !== null)
      .map((url) => ({ name: sourceNameFromUrl(url), url, custom: true })),
  ];

  const results = await Promise.all(
    entries.map(async (source) => {
      try {
        const response = await fetcher(source.url, {
          headers: {
            accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml',
            'user-agent': userAgent(),
          },
          ...(source.custom ? { redirect: 'error' as const } : {}),
          signal: AbortSignal.timeout(5000),
        });
        if (!response.ok)
          return { items: [] as WireItem[], failed: source.name, custom: !!source.custom };
        const xml = await response.text();
        return {
          items: parseFeed(xml, source.name, {
            place: source.place,
            language: source.language,
          }).slice(0, PER_SOURCE),
          failed: null,
          custom: !!source.custom,
        };
      } catch {
        return { items: [] as WireItem[], failed: source.name, custom: !!source.custom };
      }
    }),
  );

  const preferredPlaces = new Set((options.places ?? []).map((p) => p.toUpperCase()));
  const preferredLangs = new Set((options.languages ?? []).map((l) => l.toLowerCase()));
  const customSources = new Set(entries.filter((e) => e.custom).map((e) => e.name));

  const boost = (item: WireItem): number => {
    let score = 0;
    if (customSources.has(item.source)) score += 4;
    if (item.place && preferredPlaces.has(item.place.toUpperCase())) score += 2;
    if (item.language && preferredLangs.has(item.language.toLowerCase())) score += 1;
    return score;
  };

  const seen = new Set<string>();
  const items = results
    .flatMap((result) => result.items)
    .filter((item) => {
      if (seen.has(item.link)) return false;
      seen.add(item.link);
      return true;
    })
    .sort((a, b) => {
      const diff = boost(b) - boost(a);
      return diff !== 0 ? diff : stamp(b.published) - stamp(a.published);
    })
    .slice(0, SHOWN);

  return {
    items,
    failed: results.flatMap((result) => (result.failed ? [result.failed] : [])),
  };
}

function stamp(iso: string | null): number {
  if (!iso) return 0;
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function defaultFetcher(url: string, init?: RequestInit): Promise<Response> {
  return fetch(url, { ...init, next: { revalidate: 300 } });
}
