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
}

const fold = (text: string) =>
  text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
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

export function pickCards(
  wire: WireItem[],
  interests: Interests | null,
  count = HOME_CARDS,
): { items: WireItem[]; personal: boolean } {
  if (!interests || (!interests.outlets.length && !interests.people.length))
    return { items: wire.slice(0, count), personal: false };
  const mine = wire.filter(
    (item) => matchesOutlet(item, interests.outlets) || namesPerson(item, interests.people),
  );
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
