import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ArticleEnding } from './ArticleEnding';

const context = {
  articleId: 'a1b2c3d4e5f6',
  sourceUrl: null,
  sourceTitle: null,
  published: true,
  authorPath: null,
  today: '2026-12-17',
};

describe('ArticleEnding', () => {
  it('renders one primary button and the rest as links, in the reader’s language', () => {
    const html = renderToStaticMarkup(
      <ArticleEnding
        language="de"
        context={context}
        stored={[{ type: 'learn', url: 'https://example.org/data' }, { type: 'discuss' }]}
      />,
    );
    expect(html).toContain('Was können Sie jetzt tun?');
    expect(html.match(/bb-button--primary/g)).toHaveLength(1);
    expect(html).toContain('Selbst ausprobieren');
    expect(html).toContain('Eine Antwort schreiben');
    expect(html).toContain('rel="noopener noreferrer"');
  });
  it('renders nothing when there is nothing to offer', () => {
    expect(
      renderToStaticMarkup(
        <ArticleEnding language="en" context={{ ...context, published: false }} stored={null} />,
      ),
    ).toBe('');
  });
});
