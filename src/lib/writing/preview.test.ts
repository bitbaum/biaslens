import { describe, expect, it } from 'vitest';

import { previewMarkdown, previewParts } from './preview';

describe('the preview draws charts and diagrams as published', () => {
  it('splits a body at its chart and mermaid fences, keeping the prose around them', () => {
    const body =
      'Intro.\n\n```chart\ntitle: Seats\nplace,seats\nA,3\n```\n\nMiddle.\n\n```mermaid\ntimeline\n  1993 : Split\n```\n\nEnd.';
    expect(previewParts(body).map((p) => p.kind)).toEqual([
      'text',
      'chart',
      'text',
      'mermaid',
      'text',
    ]);
    expect(previewParts(body)[1]).toEqual({
      kind: 'chart',
      source: 'title: Seats\nplace,seats\nA,3',
    });
    expect(previewParts(body)[3]).toEqual({ kind: 'mermaid', code: 'timeline\n  1993 : Split' });
  });

  it('leaves other code and an unclosed fence as text', () => {
    const body = 'A\n\n```js\nx\n```\n\n```chart\nunclosed';
    expect(previewParts(body)).toEqual([{ kind: 'text', text: body }]);
  });
});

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
