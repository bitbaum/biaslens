import { describe, expect, it } from 'vitest';

import type { Profile } from '@/lib/entities/profile';

import { personCard } from './person-card';

const record = (over: Partial<Profile> = {}): Profile => ({
  qid: 'Q1807818',
  label: 'Laura Rudas',
  description: 'österreichische Politikerin',
  kind: 'person',
  facts: [
    { property: 'P106', values: [{ label: 'Politikerin', qid: 'Q82955' }], source: 'x' },
    { property: 'P39', values: [{ label: 'Abgeordnete zum Nationalrat', qid: 'Q1' }], source: 'x' },
    { property: 'P102', values: [{ label: 'SPÖ', qid: 'Q2' }], source: 'x' },
  ],
  ownershipChain: [],
  wikidataUrl: 'https://www.wikidata.org/wiki/Q1807818',
  wikipedia: {
    url: 'https://de.wikipedia.org/wiki/Laura_Rudas',
    extract:
      'Laura Rudas ist eine ehemalige österreichische Politikerin und Managerin bei Palantir.',
  },
  ...over,
});

describe('who a simulated person is', () => {
  it('lists the public record with where each line comes from, the Wikipedia opening last', () => {
    expect(personCard(record())).toBe(
      [
        'Positions held (Wikidata): Abgeordnete zum Nationalrat',
        'Occupation (Wikidata): Politikerin',
        'Party (Wikidata): SPÖ',
        'Wikipedia: Laura Rudas ist eine ehemalige österreichische Politikerin und Managerin bei Palantir.',
      ].join('\n'),
    );
  });
  it('is empty without a record, for an outlet, or with nothing on it', () => {
    expect(personCard(null)).toBeNull();
    expect(personCard(record({ kind: 'outlet' }))).toBeNull();
    expect(personCard(record({ facts: [], wikipedia: null }))).toBeNull();
  });

  it('puts what the person founded or chairs first', () => {
    const card = personCard(record(), ['Chairs (Wikidata): Palantir Technologies']);
    expect(card?.split('\n')[0]).toBe('Chairs (Wikidata): Palantir Technologies');
  });
});
