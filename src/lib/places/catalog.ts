/**
 * Places for reader feeds and regional editions.
 *
 * Uses Solon (`solon.orangecat.ch/api/v1/places`) as the canonical place SSOT
 * when searching subnational or city places, with a compact built-in country
 * list so country selection works offline and in tests.
 */
import type { OutputLanguage } from '@/lib/config/languages';

export interface PlaceOption {
  code: string;
  labels: Record<'en' | 'de' | 'fr' | 'ru', string>;
}

export const CORE_PLACES: readonly PlaceOption[] = [
  {
    code: 'CH',
    labels: { en: 'Switzerland', de: 'Schweiz', fr: 'Suisse', ru: 'Швейцария' },
  },
  {
    code: 'RU',
    labels: { en: 'Russia', de: 'Russland', fr: 'Russie', ru: 'Россия' },
  },
  {
    code: 'US',
    labels: { en: 'United States', de: 'USA', fr: 'États-Unis', ru: 'США' },
  },
  {
    code: 'GB',
    labels: {
      en: 'United Kingdom',
      de: 'Vereinigtes Königreich',
      fr: 'Royaume-Uni',
      ru: 'Великобритания',
    },
  },
  {
    code: 'DE',
    labels: { en: 'Germany', de: 'Deutschland', fr: 'Allemagne', ru: 'Германия' },
  },
  {
    code: 'FR',
    labels: { en: 'France', de: 'Frankreich', fr: 'France', ru: 'Франция' },
  },
  {
    code: 'UA',
    labels: { en: 'Ukraine', de: 'Ukraine', fr: 'Ukraine', ru: 'Украина' },
  },
  {
    code: 'WORLD',
    labels: { en: 'Global', de: 'Weltweit', fr: 'Monde', ru: 'Мир' },
  },
] as const;

export interface PlaceHit {
  code: string;
  name: string;
  path?: string;
}

const SOLON_PLACES_API = 'https://solon.orangecat.ch/api/v1/places';

export function isValidPlaceCode(value: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,79}$/.test(value);
}

export function placeLabel(code: string, language: OutputLanguage): string {
  const key = language === 'de-CH' ? 'de' : language;
  const hit = CORE_PLACES.find((item) => item.code.toLowerCase() === code.toLowerCase());
  if (hit) return hit.labels[key];
  return code;
}

/**
 * Search places via Solon's places SSOT, falling back to the built-in country
 * list when Solon cannot be reached or returns nothing.
 */
export async function searchSolonPlaces(
  query: string,
  language: OutputLanguage,
  fetchImpl: typeof globalThis.fetch = globalThis.fetch,
): Promise<PlaceHit[]> {
  const q = query.trim().slice(0, 80);
  if (!q) return [];
  const locale = language === 'de-CH' ? 'de' : language;
  const local = CORE_PLACES.filter(
    (item) =>
      Object.values(item.labels).some((label) => label.toLowerCase().includes(q.toLowerCase())) ||
      item.code.toLowerCase() === q.toLowerCase(),
  ).map((item) => ({ code: item.code, name: placeLabel(item.code, language) }));

  try {
    const response = await fetchImpl(
      `${SOLON_PLACES_API}?q=${encodeURIComponent(q)}&locale=${encodeURIComponent(locale)}`,
      { signal: AbortSignal.timeout(4_000), headers: { accept: 'application/json' } },
    );
    if (!response.ok) return local;
    const data = (await response.json()) as {
      places?: Array<{ canonicalPath?: string; name?: string; path?: string }>;
    };
    const solonHits: PlaceHit[] = (data.places ?? [])
      .filter((p) => typeof p.canonicalPath === 'string' && typeof p.name === 'string')
      .slice(0, 8)
      .map((p) => ({
        code: p.canonicalPath!,
        name: p.name!,
        path: p.path,
      }));
    const seen = new Set(local.map((h) => h.code.toLowerCase()));
    return [...local, ...solonHits.filter((h) => !seen.has(h.code.toLowerCase()))].slice(0, 10);
  } catch {
    return local;
  }
}
