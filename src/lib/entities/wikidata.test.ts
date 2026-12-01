import { describe, expect, it } from 'vitest';

import { checkPublicFigure, getEntities, personTies, tiesLines, type Fetch } from './wikidata';

function fakeFetch(routes: Record<string, unknown>): Fetch {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    const action = new URL(url).searchParams.get('action')!;
    const body =
      typeof routes[action] === 'function'
        ? (routes[action] as (u: string) => unknown)(url)
        : routes[action];
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
  }) as Fetch;
}

const journalist = {
  id: 'Q100',
  labels: { de: { value: 'Erika Beispiel' } },
  descriptions: { de: { value: 'Schweizer Journalistin' } },
  claims: {
    P106: [{ mainsnak: { datavalue: { value: { id: 'Q1930187' } } }, rank: 'normal' }],
    P108: [{ mainsnak: { datavalue: { value: { id: 'Q555' } } }, rank: 'normal' }],
    P569: [
      { mainsnak: { datavalue: { value: { time: '+1970-01-01T00:00:00Z' } } }, rank: 'normal' },
    ],
  },
  sitelinks: { dewiki: { title: 'Erika Beispiel' } },
};

describe('checkPublicFigure', () => {
  it('accepts a journalist with a Wikipedia article whose name matches', async () => {
    const result = await checkPublicFigure(
      'erika  beispiel',
      'de-CH',
      fakeFetch({
        wbsearchentities: {
          search: [
            { id: 'Q100', label: 'Erika Beispiel' },
            { id: 'Q101', label: 'Erika Beispielhaft' },
          ],
        },
        wbgetentities: { entities: { Q100: journalist } },
      }),
    );
    expect(result).toMatchObject({ ok: true, qid: 'Q100', occupations: ['journalist'] });
  });

  it('refuses a private person (no public-voice occupation or no Wikipedia article)', async () => {
    const result = await checkPublicFigure(
      'Erika Beispiel',
      'de',
      fakeFetch({
        wbsearchentities: { search: [{ id: 'Q100', label: 'Erika Beispiel' }] },
        wbgetentities: { entities: { Q100: { ...journalist, sitelinks: {} } } },
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'not_public_voice' });
  });

  it('asks instead of guessing when two public figures share the name', async () => {
    const result = await checkPublicFigure(
      'Erika Beispiel',
      'de',
      fakeFetch({
        wbsearchentities: {
          search: [
            { id: 'Q100', label: 'Erika Beispiel' },
            { id: 'Q200', label: 'Erika Beispiel' },
          ],
        },
        wbgetentities: { entities: { Q100: journalist, Q200: { ...journalist, id: 'Q200' } } },
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: 'ambiguous' });
  });

  it('reports a failed lookup rather than a negative answer', async () => {
    const failing = (async () => new Response('', { status: 503 })) as unknown as Fetch;
    expect(await checkPublicFigure('Anyone', 'en', failing)).toEqual({
      ok: false,
      reason: 'lookup_failed',
    });
  });
});

describe('getEntities', () => {
  it('reads item claims, times and the Wikipedia article in the reader’s language first', async () => {
    const [entity] = await getEntities(
      ['Q100', 'bad id'],
      'de',
      fakeFetch({ wbgetentities: { entities: { Q100: journalist } } }),
    );
    expect(entity).toMatchObject({
      qid: 'Q100',
      label: 'Erika Beispiel',
      claims: { P106: ['Q1930187'], P108: ['Q555'] },
      times: { P569: ['+1970-01-01T00:00:00Z'] },
      wikipedia: { language: 'de', url: 'https://de.wikipedia.org/wiki/Erika_Beispiel' },
      url: 'https://www.wikidata.org/wiki/Q100',
    });
  });
});

describe('getEntities', () => {
  it('reads a name Wikidata keeps only under its shared "mul" label', async () => {
    let asked = '';
    const [entity] = await getEntities(
      ['Q42'],
      'en',
      fakeFetch({
        wbgetentities: (url: string) => {
          asked = new URL(url).searchParams.get('languages') ?? '';
          return {
            entities: {
              Q42: { id: 'Q42', labels: { mul: { value: 'Douglas Adams' } }, claims: {} },
            },
          };
        },
      }),
    );
    expect(asked.split('|')).toContain('mul');
    expect(entity?.label).toBe('Douglas Adams');
  });

  it('prefers a label in the reader’s language over the shared one', async () => {
    const [entity] = await getEntities(
      ['Q1'],
      'de',
      fakeFetch({
        wbgetentities: {
          entities: {
            Q1: {
              id: 'Q1',
              labels: { mul: { value: 'Geneva' }, de: { value: 'Genf' } },
              claims: {},
            },
          },
        },
      }),
    );
    expect(entity?.label).toBe('Genf');
  });
});

describe('an item with no name in the reader’s languages', () => {
  it('is asked again for its name in any language, never shown as a bare id', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (input: string | URL) => {
      const url = new URL(String(input));
      calls.push(url.searchParams.get('languages') ?? '(all)');
      const labels = url.searchParams.get('languages')
        ? {}
        : { ja: { value: '山田太郎' }, it: { value: 'Taro Yamada' } };
      return Response.json({
        entities: { Q139586319: { id: 'Q139586319', labels, claims: {}, sitelinks: {} } },
      });
    }) as typeof fetch;
    const [entity] = await getEntities(['Q139586319'], 'de', fetchImpl);
    expect(entity?.label).toBe('Taro Yamada');
    expect(calls).toHaveLength(2);
  });
});

describe('personTies', () => {
  const org = (id: string, label: string, claims: Record<string, string>) => ({
    id,
    labels: { en: { value: label } },
    claims: Object.fromEntries(
      Object.entries(claims).map(([property, value]) => [
        property,
        [{ mainsnak: { datavalue: { value: { id: value } } }, rank: 'normal' }],
      ]),
    ),
    sitelinks: {},
  });

  it('reads which tie each organisation records, from its own statements', async () => {
    let searched = '';
    const ties = await personTies(
      'Q705525',
      'en',
      fakeFetch({
        query: (url: string) => {
          searched = new URL(url).searchParams.get('srsearch')!;
          return { query: { search: [{ title: 'Q2047336' }, { title: 'Q1' }, { title: 'Q3' }] } };
        },
        wbgetentities: {
          entities: {
            Q2047336: org('Q2047336', 'Palantir Technologies', {
              P112: 'Q705525',
              P488: 'Q705525',
            }),
            Q1: org('Q1', 'Founders Fund', { P112: 'Q705525' }),
            Q3: org('Q3', 'Unrelated', { P112: 'Q9' }),
          },
        },
      }),
    );
    expect(searched).toBe(
      'haswbstatement:P112=Q705525|P169=Q705525|P488=Q705525|P3320=Q705525|P127=Q705525',
    );
    expect(ties).toEqual({
      founded: ['Palantir Technologies', 'Founders Fund'],
      leads: [],
      chairs: ['Palantir Technologies'],
      board: [],
      owns: [],
    });
    expect(tiesLines(ties)).toEqual([
      'Founded or co-founded (Wikidata): Palantir Technologies, Founders Fund',
      'Chairs (Wikidata): Palantir Technologies',
    ]);
  });

  it('is empty when Wikidata fails or the id is not an item', async () => {
    const failing = (async () => new Response('slow down', { status: 429 })) as Fetch;
    expect(tiesLines(await personTies('Q999999', 'en', failing))).toEqual([]);
    expect(tiesLines(await personTies('Lk3j9x0a2m1q', 'en', failing))).toEqual([]);
  });
});
