import { ArticleBody } from '@bitbaum/bip-kit/react';
import { MermaidBlock } from '@bitbaum/bip-kit/react/mermaid';
import { ArticleChartBlock } from '@bitbaum/writingkit/react/chart';
import '@bitbaum/chartkit/styles.css';

import { parseArticleBody } from '@/lib/articlekit';

/**
 * The published article body: bip-kit blocks, writingkit charts, mermaid, and
 * hood folds as native `<details>`. Used by journal posts and written articles
 * so a source file renders the same way on both.
 */
export function ArticleMarkdown({
  markdown,
  charts = 'lenient',
}: {
  markdown: string;
  charts?: 'strict' | 'lenient';
}) {
  const segments = parseArticleBody(markdown, { charts });
  const components = { chart: ArticleChartBlock, mermaid: MermaidBlock };
  return (
    <>
      {segments.map((segment, index) =>
        segment.kind === 'article' ? (
          <ArticleBody key={index} blocks={segment.blocks} components={components} />
        ) : (
          <details key={index} className="bp-deep">
            <summary className="bp-deep-summary">{segment.title}</summary>
            <div className="bp-deep-body">
              <ArticleBody blocks={segment.blocks} components={components} />
            </div>
          </details>
        ),
      )}
    </>
  );
}
