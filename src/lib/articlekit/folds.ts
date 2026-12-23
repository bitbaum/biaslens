/**
 * Hood folds: a technical section the reader opens if they want it.
 *
 * OrangeCat and Loki already write these as a fence. bip-kit parses an unknown
 * fence as a code block whose `lang` is the whole info string, so without this
 * lift the fold shows as a code listing (or, if a writer used a heading, as a
 * plain heading). The published page turns it into a native `<details>`.
 *
 *     ```deep Under the hood: the grammar
 *     ordinary markdown, any blocks
 *     ```
 *
 * `hood` is accepted as the same fence, so a file that names the fold that way
 * still opens.
 */
import {
  normalizeMarkdown,
  parseContentBlocks,
  type ContentBlock,
  type ParseOptions,
} from '@bitbaum/bip-kit';

export const HOOD_FENCE_LANGS = ['deep', 'hood'] as const;

export function hoodFenceLang(lang: string): (typeof HOOD_FENCE_LANGS)[number] | null {
  const first = lang.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return first === 'deep' || first === 'hood' ? first : null;
}

export function isHoodBlock(block: ContentBlock): block is Extract<ContentBlock, { type: 'code' }> {
  return block.type === 'code' && hoodFenceLang(block.lang) !== null;
}

export function hoodTitle(lang: string): string {
  const kind = hoodFenceLang(lang);
  if (!kind) return 'Under the hood';
  return lang.trim().slice(kind.length).trim() || 'Under the hood';
}

/** Re-parse the inside of a fold as ordinary article markdown. */
export function hoodBlocks(text: string, options?: ParseOptions): ContentBlock[] {
  return parseContentBlocks(normalizeMarkdown(text), options);
}

export type ArticleSegment =
  | { kind: 'article'; blocks: ContentBlock[] }
  | { kind: 'hood'; title: string; blocks: ContentBlock[] };

/** The block stream with every hood fold lifted into its own segment. */
export function toArticleSegments(
  blocks: ContentBlock[],
  options?: ParseOptions,
): ArticleSegment[] {
  const segments: ArticleSegment[] = [];
  let current: ContentBlock[] = [];
  const flush = () => {
    if (current.length > 0) segments.push({ kind: 'article', blocks: current });
    current = [];
  };
  for (const block of blocks) {
    if (isHoodBlock(block)) {
      flush();
      segments.push({
        kind: 'hood',
        title: hoodTitle(block.lang),
        blocks: hoodBlocks(block.text, options),
      });
      continue;
    }
    current.push(block);
  }
  flush();
  return segments;
}

const DETAILS = /<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;

function plainSummary(html: string): string {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Split a body at raw `<details><summary>` folds. bip-kit escapes HTML, so
 * these tags must be lifted before the markdown parser sees them.
 */
export function splitDetailsFolds(
  markdown: string,
): { kind: 'markdown' | 'details'; title?: string; text: string }[] {
  const parts: { kind: 'markdown' | 'details'; title?: string; text: string }[] = [];
  let last = 0;
  for (const match of markdown.matchAll(DETAILS)) {
    const index = match.index ?? 0;
    if (index > last) parts.push({ kind: 'markdown', text: markdown.slice(last, index) });
    parts.push({
      kind: 'details',
      title: plainSummary(match[1] ?? '') || 'Under the hood',
      text: (match[2] ?? '').trim(),
    });
    last = index + match[0].length;
  }
  if (last < markdown.length) parts.push({ kind: 'markdown', text: markdown.slice(last) });
  return parts.length ? parts : [{ kind: 'markdown', text: markdown }];
}

function parseMarkdownSegments(markdown: string, options?: ParseOptions): ArticleSegment[] {
  if (!markdown.trim()) return [];
  return toArticleSegments(parseContentBlocks(normalizeMarkdown(markdown), options), options);
}

/** Parse a markdown body and lift both ```deep / ```hood fences and <details> folds. */
export function parseArticleBody(markdown: string, options?: ParseOptions): ArticleSegment[] {
  const segments: ArticleSegment[] = [];
  for (const part of splitDetailsFolds(markdown)) {
    if (part.kind === 'details') {
      segments.push({
        kind: 'hood',
        title: part.title ?? 'Under the hood',
        blocks: hoodBlocks(part.text, options),
      });
      continue;
    }
    segments.push(...parseMarkdownSegments(part.text, options));
  }
  return segments;
}
