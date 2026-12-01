import { describe, expect, it } from 'vitest';

import { findProfiles } from './find';

type Item = {
  id: string;
  label: string;
  description?: string;
  types: string[];
  wiki?: boolean;
  image?: string;
  died?: string;
};

/** A stand-in for Wikidata's search and entity endpoints. */
function wikidata(items: Item[], search: { id: string; match?: string }[]) {
  return (async (input: string | URL) => {
    const url = new URL(String(input));
    const action = url.searchParams.get('action');
    const body =
      action === 'wbsearchentities'
        ? {
            search: search.map(({ id, match }) => {
              const item = items.find((entry) => entry.id === id)!;
              return {
                id,
                label: item.label,
                description: item.description,
                match: { text: match ?? item.label },
              };
            }),
          }
        : {
            entities: Object.fromEntries(
              (url.searchParams.get('ids') ?? '')
                .split('|')
                .map((id) => items.find((entry) => entry.id === id))
                .filter((item): item is Item => !!item)
                .map((item) => [
                  item.id,
                  {
                    id: item.id,
                    labels: { en: { value: item.label } },
                    descriptions: item.description ? { en: { value: item.description } } : {},
                    claims: {
                      P31: item.types.map((type) => ({
                        mainsnak: { datavalue: { value: { id: type } } },
                      })),
                      ...(item.image
                        ? { P18: [{ mainsnak: { datavalue: { value: item.image } } }] }
                        : {}),
                      ...(item.died
                        ? { P570: [{ mainsnak: { datavalue: { value: { time: item.died } } } }] }
                        : {}),
                    },
                    sitelinks: item.wiki
                      ? {
                          enwiki: {
                            title: item.label,
                            url: `https://en.wikipedia.org/wiki/${item.label.replace(/ /g, '_')}`,
                          },
                        }
                      : {},
                  },
                ]),
            ),
          };
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
}

describe('finding a profile by name', () => {
  it('offers every public match, the exact name first, and never picks for the reader', async () => {
    const result = await findProfiles(
      'Peter Müller',
      'de',
      wikidata(
        [
          {
            id: 'Q1',
            label: 'Peter Müller',
            description: 'Schweizer Journalist',
            types: ['Q5'],
            wiki: true,
            image: 'Peter Mueller.jpg',
          },
          {
            id: 'Q2',
            label: 'Peter Müller',
            description: 'deutscher Politiker',
            types: ['Q5'],
            wiki: true,
          },
          {
            id: 'Q3',
            label: 'Peter Müller-Meier',
            description: 'Historiker',
            types: ['Q5'],
            wiki: true,
            died: '+1950-01-01T00:00:00Z',
          },
          // On Wikidata, but no Wikipedia article: not offered.
          { id: 'Q4', label: 'Peter Müller', description: 'Gemeinderat', types: ['Q5'] },
          // A street, not a person or an outlet.
          { id: 'Q5', label: 'Peter-Müller-Strasse', types: ['Q79007'], wiki: true },
        ],
        [
          { id: 'Q3', match: 'Peter Müller-Meier' },
          { id: 'Q1' },
          { id: 'Q2' },
          { id: 'Q4' },
          { id: 'Q5' },
        ],
      ),
    );
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.found.map((item) => [item.qid, item.exact])).toEqual([
      ['Q1', true],
      ['Q2', true],
      ['Q3', false],
    ]);
    expect(result.found[0]!.image?.page).toBe(
      'https://commons.wikimedia.org/wiki/File:Peter_Mueller.jpg',
    );
    expect(result.found[2]!.died).toBe('1950');
    expect(result.notOffered.map((item) => [item.qid, item.reason])).toEqual([
      ['Q4', 'no_article'],
      ['Q5', 'other_kind'],
    ]);
  });

  it('finds an outlet by its type', async () => {
    const result = await findProfiles(
      'Republik',
      'de',
      wikidata(
        [
          {
            id: 'Q9',
            label: 'Republik',
            description: 'Schweizer Online-Magazin',
            types: ['Q1153191'],
            wiki: true,
          },
        ],
        [{ id: 'Q9' }],
      ),
    );
    expect(result.status === 'ok' && result.found[0]?.kind).toBe('outlet');
  });

  it('finds companies, public bodies and countries, each as its own kind', async () => {
    const result = await findProfiles(
      'Palantir',
      'en',
      wikidata(
        [
          {
            id: 'Q2047336',
            label: 'Palantir Technologies',
            description: 'American software company',
            types: ['Q891723'],
            wiki: true,
          },
          {
            id: 'Q39',
            label: 'Switzerland',
            description: 'country in Europe',
            types: ['Q3624078'],
            wiki: true,
          },
          {
            id: 'Q7',
            label: 'SPÖ',
            description: 'Austrian political party',
            types: ['Q7278'],
            wiki: true,
          },
        ],
        [{ id: 'Q2047336' }, { id: 'Q39' }, { id: 'Q7' }],
      ),
    );
    if (result.status !== 'ok') throw new Error(result.status);
    expect(result.found.map((item) => [item.qid, item.kind])).toEqual([
      ['Q2047336', 'organisation'],
      ['Q39', 'country'],
      ['Q7', 'organisation'],
    ]);
  });

  it('says so when Wikidata cannot be reached, instead of "not found"', async () => {
    const result = await findProfiles('X Y', 'en', (async () => {
      throw new Error('down');
    }) as typeof fetch);
    expect(result.status).toBe('lookup_failed');
  });
});
