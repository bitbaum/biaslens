import { describe, expect, it } from 'vitest';

import type { PublicFigureCheck } from '@/lib/entities/wikidata';

import { checkedOthers } from './others';

const found = (qid: string, label: string, description: string, died: string | null = null) =>
  ({
    ok: true,
    qid,
    label,
    description,
    url: `https://www.wikidata.org/wiki/${qid}`,
    occupations: [],
    died,
  }) satisfies PublicFigureCheck;

describe('who else could answer', () => {
  it('keeps public figures only, and says who they are from Wikidata, not from the model', async () => {
    const others = await checkedOthers(
      [
        { name: 'Peter Thiel', mentioned: true, why: 'Ein Kritiker von Palantir.' },
        { name: 'ICE', mentioned: true, why: 'Eine Behörde.' },
        { name: 'Hannah Arendt', mentioned: true, why: 'Wird zitiert.', historic: false },
        { name: 'P. Thiel', mentioned: false, why: 'Noch einmal.' },
      ],
      'de',
      async (name) => {
        if (name.includes('Thiel'))
          return found('Q705525', 'Peter Thiel', 'US-amerikanischer Investor');
        if (name === 'Hannah Arendt')
          return found('Q60025', 'Hannah Arendt', 'politische Theoretikerin', '1975');
        return { ok: false, reason: 'not_public_voice' };
      },
    );
    expect(others).toEqual([
      {
        name: 'Peter Thiel',
        mentioned: true,
        historic: false,
        why: 'US-amerikanischer Investor',
        qid: 'Q705525',
        source: 'https://www.wikidata.org/wiki/Q705525',
      },
      {
        name: 'Hannah Arendt',
        mentioned: true,
        historic: true,
        why: 'politische Theoretikerin',
        qid: 'Q60025',
        source: 'https://www.wikidata.org/wiki/Q60025',
      },
    ]);
  });
  it('drops a name when the lookup fails', async () => {
    expect(
      await checkedOthers([{ name: 'X Y', mentioned: true, why: '' }], 'en', async () => {
        throw new Error('down');
      }),
    ).toEqual([]);
  });
});
