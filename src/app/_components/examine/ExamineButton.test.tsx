import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ExamineButton, shouldSubmit } from './ExamineButton';

describe('ExamineButton', () => {
  it('is a plain, ready primary button before it is pressed', () => {
    const html = renderToStaticMarkup(<ExamineButton pending={false} />);
    expect(html).toContain('type="submit"');
    expect(html).toContain('bb-button--primary');
    expect(html).toContain('>Examine</button>');
    expect(html).not.toContain('aria-busy');
    expect(html).not.toContain('aria-disabled');
    expect(html).not.toContain('spinner');
  });

  it('shows a spinner and says it is busy the moment it is pressed, keeping its label', () => {
    const html = renderToStaticMarkup(<ExamineButton pending />);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).toMatch(/<span class="[^"]*spinner[^"]*" aria-hidden="true"><\/span>Examine/);
    // aria-disabled, not disabled: focus stays on the button for keyboard and screen-reader users.
    expect(html).not.toMatch(/\sdisabled=""/);
  });
});

describe('shouldSubmit', () => {
  it('lets the first submit through and refuses a second while the page opens', () => {
    expect(shouldSubmit(false, 'https://example.org/a')).toBe(true);
    expect(shouldSubmit(true, 'https://example.org/a')).toBe(false);
  });

  it('refuses an empty link', () => {
    expect(shouldSubmit(false, '   ')).toBe(false);
  });
});
