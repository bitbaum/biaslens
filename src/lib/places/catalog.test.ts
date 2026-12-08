import { describe, expect, it } from 'vitest';

import { placeLabel, searchSolonPlaces } from './catalog';

describe('places catalog', () => {
  it('localizes core places in every UI language including Russian', () => {
    expect(placeLabel('CH', 'en')).toBe('Switzerland');
    expect(placeLabel('CH', 'de-CH')).toBe('Schweiz');
    expect(placeLabel('CH', 'fr')).toBe('Suisse');
    expect(placeLabel('CH', 'ru')).toBe('Швейцария');
  });

  it('uses Solon results when reachable and falls back cleanly on error', async () => {
    const solon = await searchSolonPlaces('Zurich', 'en', async () =>
      Response.json({
        places: [{ canonicalPath: 'CH/ZH', name: 'Zürich', path: 'Switzerland / Zürich' }],
      }),
    );
    expect(solon).toEqual([{ code: 'CH/ZH', name: 'Zürich', path: 'Switzerland / Zürich' }]);

    const fallback = await searchSolonPlaces('Швейц', 'ru', async () => {
      throw new Error('offline');
    });
    expect(fallback).toEqual([{ code: 'CH', name: 'Швейцария' }]);
  });
});
