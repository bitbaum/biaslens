import { describe, expect, it } from 'vitest';

import { previewMarkdown } from './preview';

describe('the writing preview', () => {
  it('shows _underscore_ emphasis as italic, like the published page', () => {
    expect(previewMarkdown('Some _italic_ words, and (_this one_).')).toBe(
      'Some *italic* words, and (*this one*).',
    );
    expect(previewMarkdown('_Start_ of a line')).toBe('*Start* of a line');
  });

  it('leaves snake_case, links and code alone', () => {
    expect(previewMarkdown('a snake_case_name here')).toBe('a snake_case_name here');
    expect(previewMarkdown('see https://example.com/a_b_c')).toBe('see https://example.com/a_b_c');
    expect(previewMarkdown('use `_x_` in code')).toBe('use `_x_` in code');
    expect(previewMarkdown('```\n_kept_\n```\n_changed_')).toBe('```\n_kept_\n```\n*changed*');
  });
});
