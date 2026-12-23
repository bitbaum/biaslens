import { describe, expect, it } from 'vitest';

import { frontmatterFromMeta } from '@/lib/articlekit';

describe('series frontmatter on a journal entry', () => {
  it('reads series, order and title from bip-kit meta', () => {
    const { frontmatter } = frontmatterFromMeta({
      title: 'Why the river rose',
      series: 'river-notes',
      series_title: 'River notes',
      series_order: '1',
    });
    expect(frontmatter.series).toBe('river-notes');
    expect(frontmatter.seriesOrder).toBe(1);
    expect(frontmatter.seriesTitle).toBe('River notes');
  });
});
