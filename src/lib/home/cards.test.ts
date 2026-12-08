import { describe, expect, it } from 'vitest';

import type { WireItem } from '@/lib/wire/parse';

import { freshness, pickCards } from './cards';

const item = (
  title: string,
  source: string,
  extra?: Partial<Pick<WireItem, 'place' | 'language'>>,
): WireItem =>
  ({
    title,
    source,
    link: `https://example.ch/${encodeURIComponent(title)}`,
    published: null,
    ...extra,
  }) as WireItem;

const WIRE = [
  item('Budget passes the council', 'SRF', { place: 'CH', language: 'de' }),
  item('Rail strike ends', 'NZZ', { place: 'CH', language: 'de' }),
  item('Peter Thiel buys a newspaper', 'Le Temps', { place: 'CH', language: 'fr' }),
  item('Snow in June', 'Watson', { place: 'CH', language: 'de' }),
  item('Алексей Навальный и суд в Москве', 'Meduza', { place: 'RU', language: 'ru' }),
  item('Semiconductor export rules tighten', 'BBC News', { place: 'GB', language: 'en' }),
];

describe('pickCards', () => {
  it('shows the newest three when signed out', () => {
    expect(pickCards(WIRE, null)).toEqual({ items: WIRE.slice(0, 3), personal: false });
  });

  it('puts what the reader follows first, then fills with the newest', () => {
    const picked = pickCards(WIRE, { outlets: ['Watson'], people: ['Peter Thiel'] });
    expect(picked.personal).toBe(true);
    expect(picked.items.map((i) => i.source)).toEqual(['Le Temps', 'Watson', 'SRF']);
  });

  it('does not match a single word as a person', () => {
    expect(pickCards(WIRE, { outlets: [], people: ['Snow'] }).personal).toBe(false);
  });

  it('matches Cyrillic person names, topics, places, and languages', () => {
    const picked = pickCards(WIRE, {
      outlets: [],
      people: ['Алексей Навальный'],
      topics: ['semiconductor'],
      places: ['RU'],
      languages: ['fr'],
    });
    expect(picked.personal).toBe(true);
    expect(picked.items.map((i) => i.source)).toEqual(['Meduza', 'BBC News', 'Le Temps']);
  });
});

describe('freshness', () => {
  const now = Date.parse('2026-12-06T12:00:00Z');
  it('says minutes, then hours, then nothing', () => {
    expect(freshness('2026-12-06T11:48:00Z', now)).toEqual({ unit: 'minutes', count: 12 });
    expect(freshness('2026-12-06T09:00:00Z', now)).toEqual({ unit: 'hours', count: 3 });
    expect(freshness('2026-12-04T09:00:00Z', now)).toBeNull();
    expect(freshness(null, now)).toBeNull();
  });
});
