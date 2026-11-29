import { describe, expect, it } from 'vitest';

import type { Fetch } from './wikidata';
import { channelsOf, fetchWorks, likelySpeaker, mergeWorks } from './works';

const entity = {
  qid: 'Q1',
  label: 'Erika Beispiel',
  url: 'https://www.wikidata.org/wiki/Q1',
  ids: {
    P648: ['OL1A'],
    P2002: ['erikab'],
    P856: ['https://erika.example'],
    P2190: ['4711'],
    P345: ['not-an-imdb-id'],
  },
};

function catalogues(down: string[] = []): Fetch {
  return (async (input: string | URL | Request) => {
    const url = new URL(String(input));
    if (down.includes(url.hostname)) return new Response('', { status: 503 });
    if (url.hostname === 'query.wikidata.org') {
      const row = (id: string, label: string, type: string, date?: string) => ({
        w: { value: 'http://www.wikidata.org/entity/' + id },
        wLabel: { value: label },
        typeLabel: { value: type },
        ...(date ? { date: { value: date } } : {}),
      });
      return Response.json({
        results: {
          bindings: [
            row('Q10', 'Null bis Eins', 'literary work', '2014-09-16T00:00:00Z'),
            row('Q10', 'Null bis Eins', 'book'),
            row('Q11', 'Vier Vorlesungen', 'lecture'),
            row('Q12', 'Q12', 'book'),
          ],
        },
      });
    }
    if (url.hostname === 'openlibrary.org') {
      return Response.json({
        entries: [
          { title: 'Null bis Eins', key: '/works/OL5W' },
          { title: 'Der Mythos', key: '/works/OL6W', first_publish_date: 'March 1995' },
        ],
      });
    }
    if (url.hostname === 'archive.org') {
      return Response.json({
        response: {
          docs: [
            {
              identifier: 'a1',
              title: 'Erika Beispiel im Gespräch',
              mediatype: 'movies',
              date: '2024-11-18T00:00:00Z',
              creator: 'Institut Nord',
            },
            { identifier: 'a2', title: 'Ein ganz anderes Thema', mediatype: 'audio' },
            {
              identifier: 'a3',
              title: 'Wer steckt hinter Erika Beispiel? Die Wahrheit',
              mediatype: 'movies',
            },
          ],
        },
      });
    }
    throw new Error('unexpected ' + url.hostname);
  }) as Fetch;
}

describe('works', () => {
  it('gathers authored works from several catalogues, one line per title, each with its source', async () => {
    const works = await fetchWorks(entity, 'person', catalogues());
    expect(works.failed).toEqual([]);
    expect(
      works.written.map((work) => [work.title, work.kind, work.year, work.source.name]),
    ).toEqual([
      ['Null bis Eins', 'book', '2014', 'Wikidata'],
      ['Der Mythos', 'book', '1995', 'Open Library'],
      ['Vier Vorlesungen', 'lecture', null, 'Wikidata'],
    ]);
  });

  it('keeps title matches apart as unreviewed recordings, and only real matches', async () => {
    const works = await fetchWorks(entity, 'person', catalogues());
    expect(works.recordings).toEqual([
      {
        title: 'Erika Beispiel im Gespräch',
        kind: 'video',
        year: '2024',
        url: 'https://archive.org/details/a1',
        by: 'Institut Nord',
        source: { name: 'Internet Archive', url: 'https://archive.org' },
      },
    ]);
    // An outlet's name in a title says nothing: no title search for outlets.
    expect((await fetchWorks(entity, 'outlet', catalogues())).recordings).toEqual([]);
  });

  it('takes a title as a recording of someone only when it puts them at the microphone', () => {
    const name = 'Peter Thiel';
    for (const title of [
      'Peter Thiel: Zero to One',
      'Apocalypse Now? Peter Thiel on Ancient Prophecies and Modern Tech',
      'Cardinal Conversations: Reid Hoffman and Peter Thiel on "Technology and Politics"',
      'Lecture 5 Peter Thiel (Business Strategy and Monopoly Theory)',
      'David Graeber vs. Peter Thiel: Where Did the Future Go?',
    ])
      expect(likelySpeaker(title, name), title).toBe(true);
    for (const title of [
      'Whitney Webb: Trump, JD Vance bankrolled by CIA/Mossad backed billionaire Peter Thiel',
      'Elon Musk depende ideológicamente de Peter Thiel',
      'The Crazy Peter Thiel & Clavicular Connection',
      'Peter Thielemann on gardening',
    ])
      expect(likelySpeaker(title, name), title).toBe(false);
  });

  it('names a catalogue that was down and keeps the rest', async () => {
    const works = await fetchWorks(entity, 'person', catalogues(['openlibrary.org']));
    expect(works.failed).toEqual(['Open Library']);
    expect(works.written.map((work) => work.title)).toEqual(['Null bis Eins', 'Vier Vorlesungen']);
  });

  it('turns only well-formed identifiers into addresses, each with its Wikidata statement', () => {
    expect(channelsOf(entity)).toEqual([
      { name: 'Website', url: 'https://erika.example', source: entity.url + '#P856' },
      { name: 'X', url: 'https://x.com/erikab', source: entity.url + '#P2002' },
      {
        name: 'C-SPAN appearances',
        url: 'https://www.c-span.org/person/?4711',
        source: entity.url + '#P2190',
      },
      {
        name: 'Open Library',
        url: 'https://openlibrary.org/authors/OL1A',
        source: entity.url + '#P648',
      },
    ]);
  });

  it('merges by title and sorts newest first', () => {
    const work = (title: string, year: string | null) => ({
      title,
      kind: 'book' as const,
      year,
      url: 'https://x.example/' + title,
      by: null,
      source: { name: 'A', url: 'https://a.example' },
    });
    expect(
      mergeWorks([[work('Alt', '1990'), work('Neu', null)], [work('neu', '2020')]]).map((w) => [
        w.title,
        w.year,
      ]),
    ).toEqual([
      ['Neu', '2020'],
      ['Alt', '1990'],
    ]);
  });
});
