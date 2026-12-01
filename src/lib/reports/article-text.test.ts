import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import type { SourceResult } from '@/lib/analysis/source';

import { articleText } from './article-text';

const TEXT = 'Ein Artikel über die Schweiz und ihre Datenpolitik, lang genug für einen Test.';
const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');
const origin = (over: object = {}) => ({
  origin: {
    kind: 'url',
    url: 'https://news.example/a',
    textSha256: sha(TEXT),
    ...over,
  } as never,
});
const page = (text: string): SourceResult => ({
  ok: true,
  url: 'https://news.example/a',
  kind: 'html',
  title: 'A',
  text,
  truncated: false,
  metadata: null,
});

describe('the text of a saved reading’s article', () => {
  it('is read again from its link when it is still the same text', async () => {
    expect(await articleText(origin(), null, async () => page(TEXT))).toBe(TEXT);
  });
  it('is refused when the article has changed since it was read', async () => {
    expect(await articleText(origin(), null, async () => page(TEXT + ' Nachtrag.'))).toBeNull();
  });
  it('takes the reader’s copy when it is the same text, without reading the link', async () => {
    let read = 0;
    expect(
      await articleText(origin(), TEXT, async () => {
        read++;
        return page('');
      }),
    ).toBe(TEXT);
    expect(read).toBe(0);
  });
  it('cannot read a pasted text again, or a link that is gone', async () => {
    expect(await articleText(origin({ kind: 'user-pasted-text', url: null }))).toBeNull();
    expect(
      await articleText(origin(), null, async () => ({ ok: false, url: '', reason: 'gone' })),
    ).toBeNull();
  });
});
