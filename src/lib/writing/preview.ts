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
