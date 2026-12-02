import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ExamineLink } from './ExamineLink';

describe('ExamineLink (the Examine link beside a headline)', () => {
  it('goes to the examination of that article, with a spinner slot beside the label', () => {
    const html = renderToStaticMarkup(<ExamineLink url="https://example.org/a?b=1&c=2" />);
    expect(html).toContain('href="/analyze?u=https%3A%2F%2Fexample.org%2Fa%3Fb%3D1%26c%3D2"');
    expect(html).toContain('Examine');
    // The spinner is always there (no layout shift) and hidden from assistive tech;
    // it only turns visible while the link's navigation is pending.
    expect(html).toMatch(/<span class="[^"]*spinner[^"]*hint[^"]*" aria-hidden="true"><\/span>/);
    expect(html).not.toContain('hintPending');
  });
});
