/**
 * The Preview shows what publishing shows. The published page (bip-kit)
 * reads `_word_` as italic; the Preview's renderer (chatkit's Markdown) reads
 * only `*word*`, so `_italic_` appeared with its underscores. Until chatkit
 * reads both, underscore emphasis is respelled with asterisks for the Preview
 * only, outside code. A snake_case word or a URL is left as it is: the
 * underscores must stand at a word's edges.
 */
const UNDERSCORE_EM = /(^|[\s([{“‘"'«])_(?=[^\s_])([^_\n]*?[^\s_])_(?=$|[\s.,;:!?)\]}”’"'»])/g;

export function previewMarkdown(text: string): string {
  let fenced = false;
  return text
    .split('\n')
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) {
        fenced = !fenced;
        return line;
      }
      if (fenced || /^( {4}|\t)/.test(line)) return line;
      // Inline code keeps its underscores: only the parts between backticks change.
      return line
        .split(/(`[^`]*`)/)
        .map((part) => (part.startsWith('`') ? part : part.replace(UNDERSCORE_EM, '$1*$2*')))
        .join('');
    })
    .join('\n');
}

/** A piece of a body for the Preview: prose for Markdown, or a chart or diagram drawn as published. */
export type PreviewPart =
  | { kind: 'text'; text: string }
  | { kind: 'chart'; source: string }
  | { kind: 'mermaid'; code: string };

/**
 * Split a body at its ```chart and ```mermaid fences, so the Preview draws
 * them with the published page's own renderers (writingkit's chart, bip-kit's
 * mermaid) instead of showing their source. An unclosed fence stays text.
 */
export function previewParts(text: string): PreviewPart[] {
  const parts: PreviewPart[] = [];
  const re = /^```(chart|mermaid)[^\n]*\n([\s\S]*?)^```[ \t]*$/gm;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const before = text.slice(last, m.index);
    if (before.trim()) parts.push({ kind: 'text', text: before });
    const inner = m[2]!.replace(/\n$/, '');
    parts.push(
      m[1] === 'chart' ? { kind: 'chart', source: inner } : { kind: 'mermaid', code: inner },
    );
    last = m.index + m[0].length;
  }
  const rest = text.slice(last);
  if (rest.trim()) parts.push({ kind: 'text', text: rest });
  return parts;
}
