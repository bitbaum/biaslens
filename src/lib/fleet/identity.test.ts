import { describe, expect, it } from 'vitest';

import { identityFromMap } from './identity';

describe('fleet map identity', () => {
  it('reads BiasLens problem, solution, mission and vision', () => {
    expect(
      identityFromMap({
        projects: [
          {
            slug: 'biaslens',
            identity: {
              problem: 'Readers cannot tell who is speaking.',
              solution: 'Examine an article.',
              mission: 'Read the news critically.',
              vision: 'Every claim shows its source.',
            },
          },
        ],
      }),
    ).toEqual({
      problem: 'Readers cannot tell who is speaking.',
      solution: 'Examine an article.',
      mission: 'Read the news critically.',
      vision: 'Every claim shows its source.',
    });
  });

  it('returns null when the product or its identity is missing', () => {
    expect(identityFromMap({ projects: [] })).toBeNull();
    expect(identityFromMap({ projects: [{ slug: 'biaslens' }] })).toBeNull();
    expect(identityFromMap(null)).toBeNull();
  });
});
