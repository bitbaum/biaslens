/**
 * "Black out and add": the redacted copy is uploaded (never the original)
 * and lands in "Documents and sources", where the article's Markdown shows
 * it. Fictional throughout.
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { accountLabels, firstPersonCopy } from '@/lib/config/first-person-copy';
import {
  composeAccount,
  EMPTY_ACCOUNT,
  MAX_DOCUMENTS,
  parseAccount,
  withRedactedDocument,
} from '@/lib/first-person/account';

import { Redactor, uploadRedacted } from './Redactor';

afterEach(() => vi.unstubAllGlobals());

describe('the redaction panel', () => {
  it('offers "Black out and add", ready once a picture is chosen', () => {
    const html = renderToStaticMarkup(
      <Redactor copy={firstPersonCopy('en')} onAdd={() => {}} onCancel={() => {}} />,
    );
    expect(html).toContain('Black out and add');
    // Nothing to black out yet: the button waits for a picture.
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Black out and add<\/button>/);
  });
});

describe('uploading the redacted copy', () => {
  it('sends the new picture under a neutral name with its caption, and answers its address', async () => {
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const form = init.body as FormData;
      expect((form.get('file') as File).name).toBe('document.jpg');
      expect(form.get('alt')).toBe('The fine, name blacked out');
      return new Response(JSON.stringify({ ok: true, url: '/images/redacted-1.jpg' }));
    });
    vi.stubGlobal('fetch', fetch);
    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'document.jpg', {
      type: 'image/jpeg',
    });
    await expect(uploadRedacted(file, 'The fine, name blacked out')).resolves.toEqual({
      url: '/images/redacted-1.jpg',
    });
    expect(fetch).toHaveBeenCalledWith('/api/images/upload', expect.anything());
  });

  it('answers the upload’s error code when it refuses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ ok: false, error: { code: 'sign_in' } }))),
    );
    await expect(uploadRedacted(new File([], 'document.jpg'), 'x')).resolves.toEqual({
      code: 'sign_in',
    });
  });
});

describe('adding it to Documents and sources', () => {
  const doc = { caption: ' The fine, name blacked out ', image: '/images/redacted-1.jpg' };

  it('appends the picture with its caption, and no link', () => {
    const account = withRedactedDocument(
      { ...EMPTY_ACCOUNT, happened: 'I was fined at the station.' },
      doc,
    );
    expect(account.documents).toEqual([
      { caption: 'The fine, name blacked out', image: '/images/redacted-1.jpg', link: null },
    ]);
  });

  it('is in the article under "Documents and sources", and reads back', () => {
    const labels = accountLabels('en');
    const account = withRedactedDocument({ ...EMPTY_ACCOUNT, title: 'A fine' }, doc);
    const body = composeAccount(account, labels);
    expect(body).toContain(
      '## Documents and sources\n\n![The fine, name blacked out](/images/redacted-1.jpg)',
    );
    expect(parseAccount('A fine', body, [labels])?.documents).toEqual(account.documents);
  });

  it('adds nothing when no picture was uploaded, or the list is full', () => {
    expect(withRedactedDocument(EMPTY_ACCOUNT, { caption: 'x', image: ' ' })).toBe(EMPTY_ACCOUNT);
    const full = {
      ...EMPTY_ACCOUNT,
      documents: Array.from({ length: MAX_DOCUMENTS }, () => ({
        caption: 'a',
        image: null,
        link: null,
      })),
    };
    expect(withRedactedDocument(full, doc)).toBe(full);
  });
});
