import { describe, expect, it } from 'vitest';

import {
  bylineDay,
  bylineFromBody,
  bylineSource,
  cleanByline,
  formatByline,
  formatBylineDate,
} from './byline';

const empty = { authors: [], publication: null, date: null };

describe('formatByline', () => {
  it('drops the parts that are "unknown", with their separators', () => {
    expect(
      formatByline({ authors: ['unknown'], publication: 'Al Jazeera', date: 'unknown' }, 'en-GB'),
    ).toBe('Al Jazeera');
  });

  it('shows author, outlet and date in that order', () => {
    expect(
      formatByline(
        { authors: ['Jane Doe'], publication: 'Al Jazeera', date: '2026-12-02T10:00:00Z' },
        'en-GB',
      ),
    ).toBe('Jane Doe · Al Jazeera · 2 Dec 2026');
  });

  it('is empty when nothing is known, never a lone separator', () => {
    expect(formatByline(empty, 'en-GB')).toBe('');
    expect(formatByline({ authors: ['', ' '], publication: 'N/A', date: '—' }, 'en-GB')).toBe('');
  });

  it('drops an unreadable date instead of printing "Invalid Date"', () => {
    const line = formatByline({ authors: [], publication: 'Example', date: 'sometime' }, 'en-GB');
    expect(line).toBe('Example');
    expect(line).not.toMatch(/invalid/i);
  });

  it('writes the date in the reading’s language', () => {
    expect(formatByline({ authors: [], publication: 'NZZ', date: '2026-12-02' }, 'de-CH')).toMatch(
      /^NZZ · 2\. Dez\.? 2026$/,
    );
  });
});

describe('cleanByline', () => {
  it('removes placeholders in several languages and repeated authors', () => {
    expect(
      cleanByline({
        authors: ['Unknown', 'unbekannt', 'Anna Muster', 'anna muster', 'Unknown author'],
        publication: '  Unknown ',
        date: 'not stated',
        source: 'model' as const,
      }),
    ).toEqual({ authors: ['Anna Muster'], publication: null, date: null, source: 'model' });
  });

  it('drops a bare role word where a name belongs, in several languages', () => {
    for (const word of [
      'auteur',
      'Auteure',
      "l'auteur",
      'author',
      'Authors',
      'The author',
      'Autor',
      'Autorin',
      'Autor:in',
      'Autor/in',
      'der Autor',
      'Autor:',
      'autore',
      'autrice',
      'Redaktion',
      'rédaction',
      'redaction',
      'editorial staff',
      'Staff',
      'writer',
      'Journalist',
      'Autor, Redaktion',
    ]) {
      expect(cleanByline({ ...empty, authors: [word] }).authors, word).toEqual([]);
    }
    expect(
      formatByline(
        {
          authors: ['auteur'],
          publication: 'Schweizer Radio und Fernsehen (SRF)',
          date: '2026-12-05',
        },
        'en-US',
      ),
    ).toBe('Schweizer Radio und Fernsehen (SRF) · Dec 5, 2026');
  });

  it('keeps real names beside or containing a role word', () => {
    for (const name of [
      'Charlotte Onfroy-Barrier / RTS',
      'Anna Autor',
      'Paul Auteur',
      'Jane Writer',
      'SRF Redaktion',
      'Mark Staff',
    ]) {
      expect(cleanByline({ ...empty, authors: [name] }).authors, name).toEqual([name]);
    }
  });

  it('leaves an outlet alone: a role word is only checked for authors', () => {
    expect(cleanByline({ ...empty, publication: 'The Author' }).publication).toBe('The Author');
  });

  it('keeps a readable date in the form it was stored', () => {
    expect(cleanByline({ ...empty, date: '2026-11-14T14:49:37' }).date).toBe('2026-11-14T14:49:37');
  });

  it('keeps real names that merely contain a placeholder word', () => {
    expect(cleanByline({ ...empty, authors: ['Nadia Unknownova'] }).authors).toEqual([
      'Nadia Unknownova',
    ]);
  });
});

describe('bylineDay', () => {
  it('keeps the day the publisher wrote, whatever the offset', () => {
    expect(bylineDay('2026-12-02T00:30:00+01:00')).toBe('2026-12-02');
  });

  it('reads European and written-out dates', () => {
    expect(bylineDay('2.12.2026')).toBe('2026-12-02');
    expect(bylineDay('December 2, 2026')).toBe('2026-12-02');
  });

  it('refuses impossible and meaningless dates', () => {
    expect(bylineDay('2026-02-30')).toBeNull();
    expect(bylineDay('Invalid Date')).toBeNull();
    expect(bylineDay('12345')).toBeNull();
    expect(bylineDay(null)).toBeNull();
    expect(bylineDay(42)).toBeNull();
  });
});

describe('formatBylineDate', () => {
  it('is null for a missing or unreadable date', () => {
    expect(formatBylineDate('unknown', 'en-GB')).toBeNull();
    expect(formatBylineDate('', 'en-GB')).toBeNull();
  });
});

describe('placeholders in any case, in lists and on cards', () => {
  it('drops "UNKNOWN", " unknown ", and lists made only of placeholders', () => {
    const clean = cleanByline({
      authors: ['UNKNOWN', ' unknown ', 'Unknown, unknown', 'n/a; N/A'],
      publication: 'Unknown',
      date: 'UNKNOWN',
    });
    expect(clean).toEqual({ authors: [], publication: null, date: null });
  });

  it('keeps a list that contains a real name', () => {
    expect(cleanByline({ ...empty, authors: ['Ann Lee, unknown'] }).authors).toEqual([
      'Ann Lee, unknown',
    ]);
  });

  it('writes the card and page meta line without placeholders', () => {
    expect(bylineSource({ authors: ['unknown'], publication: 'Al Jazeera', date: null })).toBe(
      'Al Jazeera',
    );
    expect(bylineSource({ authors: ['Jane Doe'], publication: 'Al Jazeera', date: null })).toBe(
      'Al Jazeera · Jane Doe',
    );
    expect(bylineSource({ authors: ['unknown'], publication: 'UNKNOWN', date: null })).toBe('');
  });
});

describe('false bylines taken from the body', () => {
  // SRF, 7 Dec 2026: the body begins "Von aussen sieht man eine riesige … Lagerhalle".
  const srf =
    'Von aussen sieht man eine riesige, hochgesicherte Lagerhalle aus Beton und Stahl.\n\nIm Kanton Waadt steht seit 2017 ein Rechenzentrum.';

  it('drops a single lower-case word where a name belongs', () => {
    for (const word of ['aussen', 'außen', 'weitem', 'loin']) {
      expect(cleanByline({ ...empty, authors: [word] }).authors, word).toEqual([]);
    }
    expect(
      formatByline({ authors: ['aussen'], publication: 'SRF', date: '2026-12-05' }, 'en-GB'),
    ).toBe('SRF · 5 Dec 2026');
  });

  it('keeps the agencies that sign in lower case, and names written in lower case', () => {
    for (const name of ['dpa', 'sda', 'afp', 'danah boyd', 'Anna Muster, dpa']) {
      expect(cleanByline({ ...empty, authors: [name] }).authors, name).toEqual([name]);
    }
  });

  it('knows a one-word author that is only the start of a sentence of the body', () => {
    expect(bylineFromBody('aussen', srf)).toBe(true);
    expect(bylineFromBody('Weitem', 'Ein Satz.  Von Weitem sieht man den Turm.')).toBe(true);
    expect(bylineFromBody('far', 'By far the largest data centre in the canton.')).toBe(true);
  });

  it('keeps a real byline, and never judges a name of two words or more', () => {
    expect(bylineFromBody('Reuters', 'By Reuters\nGeneva is…')).toBe(false);
    expect(bylineFromBody('Reuters', 'By Reuters. The talks…')).toBe(false);
    expect(bylineFromBody('aussen', 'Die Halle ist von aussen grau.')).toBe(false);
    expect(bylineFromBody('Anna Muster', 'Von Anna Muster gibt es heute…')).toBe(false);
    expect(bylineFromBody('', srf)).toBe(false);
  });
});
