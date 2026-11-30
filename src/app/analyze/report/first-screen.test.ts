import { describe, expect, it } from 'vitest';

import type { Report } from '@/lib/analysis/report';

import { answerers } from './FirstScreen';

const voice = (
  name: string,
  kind: 'person' | 'organisation' | 'document' | 'anonymous' = 'person',
) => ({
  id: name,
  name,
  kind,
  affiliation: null,
  stance: 'unclear' as const,
  quotes: [],
});

describe('who could answer an article', () => {
  it('offers named people only, once each, at most four', () => {
    const report = {
      voices: [
        voice('Peter Beispiel'),
        voice('Bundesamt für Statistik', 'organisation'),
        voice('ein Insider', 'anonymous'),
        voice('Müller'),
        voice('peter beispiel'),
        voice('Hans Probe'),
        voice('Anna Muster'),
        voice('Erika Beispiel'),
        voice('Dana Muster'),
      ],
    } as unknown as Report;
    expect(answerers(report)).toEqual([
      'Peter Beispiel',
      'Hans Probe',
      'Anna Muster',
      'Erika Beispiel',
    ]);
  });
});
