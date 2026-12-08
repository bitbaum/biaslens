/**
 * The three articles on the home page. Signed out: today's three newest
 * headlines. Signed in: the reader's interests first (headlines from an
 * outlet they follow, or naming a person they follow), then the newest.
 * Pure, so the choice is tested without a database or the network.
 */
import type { WireItem } from '@/lib/wire/parse';

export const HOME_CARDS = 3;

export interface Interests {
  outlets: string[];
  people: string[];
  places?: string[];
  languages?: string[];
  topics?: string[];
}

const fold = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

function matchesOutlet(item: WireItem, outlets: string[]): boolean {
  const source = fold(item.source);
  return outlets.some((outlet) => {
    const name = fold(outlet);
    return (
      name.length > 1 &&
      (source === name || source.startsWith(name + ' ') || name.startsWith(source + ' '))
    );
  });
}

function namesPerson(item: WireItem, people: string[]): boolean {
  const title = ` ${fold(item.title)} `;
  return people.some((person) => {
    const name = fold(person);
    return name.includes(' ') && title.includes(` ${name} `);
  });
}

function matchesTopic(item: WireItem, topics: string[]): boolean {
  if (!topics.length) return false;
  const title = ` ${fold(item.title)} `;
  return topics.some((topic) => {
    const term = fold(topic);
    return term.length > 1 && title.includes(` ${term} `);
  });
}

function scoreItem(item: WireItem, interests: Interests): number {
  let score = 0;
  if (matchesOutlet(item, interests.outlets)) score += 4;
  if (namesPerson(item, interests.people)) score += 4;
  if (matchesTopic(item, interests.topics ?? [])) score += 3;
  if (
    item.place &&
    (interests.places ?? []).some((p) => p.toUpperCase() === item.place?.toUpperCase())
  ) {
    score += 2;
  }
  if (
    item.language &&
    (interests.languages ?? []).some((l) => l.toLowerCase() === item.language?.toLowerCase())
  ) {
    score += 1;
  }
  return score;
}

export function pickCards(
  wire: WireItem[],
  interests: Interests | null,
  count = HOME_CARDS,
): { items: WireItem[]; personal: boolean } {
  if (
    !interests ||
    (!interests.outlets.length &&
      !interests.people.length &&
      !(interests.places?.length ?? 0) &&
      !(interests.languages?.length ?? 0) &&
      !(interests.topics?.length ?? 0))
  ) {
    return { items: wire.slice(0, count), personal: false };
  }
  const scored = wire.map((item, idx) => ({ item, idx, score: scoreItem(item, interests) }));
  const mine = scored
    .filter((entry) => entry.score > 0)
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((entry) => entry.item);
  const chosen = mine.slice(0, count);
  for (const item of wire) {
    if (chosen.length >= count) break;
    if (!chosen.includes(item)) chosen.push(item);
  }
  return { items: chosen, personal: mine.length > 0 };
}

/** "12 minutes ago" / "3 hours ago", or null for older or unknown times. */
export function freshness(
  published: string | null,
  now: number = Date.now(),
): { unit: 'minutes' | 'hours'; count: number } | null {
  if (!published) return null;
  const at = Date.parse(published);
  if (!Number.isFinite(at)) return null;
  const minutes = Math.max(1, Math.round((now - at) / 60_000));
  if (minutes < 60) return { unit: 'minutes', count: minutes };
  const hours = Math.round(minutes / 60);
  return hours <= 24 ? { unit: 'hours', count: hours } : null;
}
