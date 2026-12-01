/**
 * The text of a saved reading's article. BiasLens does not keep articles: a
 * saved reading has only the text's fingerprint, so the text is the reader's
 * copy if it is the same text, or the article read again from its link and
 * accepted only if it is still the same text. A pasted text cannot be read
 * again.
 */
import { createHash } from 'node:crypto';

import { cleanSourceText } from '@/lib/analysis/quote-locate';
import { MAX_MODEL_CHARS } from '@/lib/analysis/run';
import { readSource, type SourceResult } from '@/lib/analysis/source';
import type { ReportResult } from '@/lib/analysis/run';

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

export async function articleText(
  result: Pick<ReportResult, 'origin'>,
  readerText: string | null = null,
  read: (url: string, max: number) => Promise<SourceResult> = readSource,
): Promise<string | null> {
  if (readerText) {
    const candidate = cleanSourceText(readerText).slice(0, MAX_MODEL_CHARS);
    if (sha(candidate) === result.origin.textSha256) return candidate;
  }
  if (!result.origin.url || result.origin.kind === 'user-pasted-text') return null;
  const fetched = await read(result.origin.url, MAX_MODEL_CHARS + 2_000).catch(() => null);
  if (!fetched?.ok) return null;
  const candidate = fetched.text.slice(0, MAX_MODEL_CHARS);
  return sha(candidate) === result.origin.textSha256 ? candidate : null;
}
