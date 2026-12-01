/**
 * Who a simulated person is, from the public record: what the writer is told
 * so it does not have to rely on what the model remembers. Built by code
 * from the stored profile (Wikidata facts and the opening of the Wikipedia
 * article), with where each line comes from. Plain data, at most ~900 chars.
 */
import type { Profile } from '@/lib/entities/profile';

const LINES: [string, string][] = [
  ['P108', 'Employer'],
  ['P39', 'Positions held'],
  ['P106', 'Occupation'],
  ['P102', 'Party'],
  ['P463', 'Member of'],
];

export function personCard(record: Profile | null | undefined, ties: string[] = []): string | null {
  if (!record || record.kind !== 'person') return null;
  // Ties first: what the person founded, runs or chairs decides whose side they are on.
  const lines: string[] = [...ties];
  for (const [property, label] of LINES) {
    const fact = record.facts.find((item) => item.property === property);
    const values = fact?.values.map((value) => value.label).slice(0, 4) ?? [];
    if (values.length) lines.push(`${label} (Wikidata): ${values.join(', ')}`);
  }
  const extract = record.wikipedia?.extract?.replace(/\s+/g, ' ').trim();
  if (extract) lines.push(`Wikipedia: ${extract.slice(0, 500)}`);
  return lines.length ? lines.join('\n') : null;
}
