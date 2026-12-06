import { beforeEach, describe, expect, it } from 'vitest';

import { clearPreviewCache, findOgImage, guardedGet, httpsUrl, ogImageOf } from './og-image';
import { previewImageSrc, verifyPreview } from './sign';

const ok = async () => ({ ok: true });

describe('ogImageOf', () => {
  it('finds og:image or twitter:image and resolves it against the page; https only', () => {
    const page = 'https://news.example.ch/a/b';
    expect(ogImageOf('<meta property="og:image" content="/img/x.jpg">', page)).toBe(
      'https://news.example.ch/img/x.jpg',
    );
    expect(
      ogImageOf('<meta content="https://cdn.example.ch/y.png" name="twitter:image">', page),
    ).toBe('https://cdn.example.ch/y.png');
    expect(
      ogImageOf('<meta property="og:image" content="http://insecure.example/z.jpg">', page),
    ).toBeNull();
    expect(ogImageOf('<p>no picture</p>', page)).toBeNull();
    expect(httpsUrl('javascript:alert(1)')).toBeNull();
  });
});

describe('guardedGet', () => {
  it('checks every redirect hop against the guard', async () => {
    const seen: string[] = [];
    const validate = async (url: string) => {
      seen.push(url);
      return { ok: !url.includes('169.254') };
    };
    const fetch = async (url: string) =>
      url.endsWith('/start')
        ? new Response(null, { status: 302, headers: { location: 'https://169.254.169.254/meta' } })
        : new Response('secret');
    expect(
      await guardedGet('https://news.example.ch/start', 'text/html', { fetch, validate }),
    ).toBeNull();
    expect(seen).toEqual(['https://news.example.ch/start', 'https://169.254.169.254/meta']);
  });

  it('gives up on a page that does not answer', async () => {
    const fetch = async () => {
      throw new DOMException('timed out', 'TimeoutError');
    };
    expect(
      await guardedGet('https://slow.example.ch/', 'text/html', { fetch, validate: ok }),
    ).toBeNull();
  });
});

describe('findOgImage', () => {
  beforeEach(() => clearPreviewCache());

  it('reads the page once and caches the answer', async () => {
    let calls = 0;
    const fetch = async () => {
      calls++;
      return new Response('<meta property="og:image" content="https://cdn.example.ch/p.jpg">', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    };
    const deps = { fetch, validate: ok, now: () => 1_000 };
    expect(await findOgImage('https://news.example.ch/story', deps)).toBe(
      'https://cdn.example.ch/p.jpg',
    );
    expect(await findOgImage('https://news.example.ch/story', deps)).toBe(
      'https://cdn.example.ch/p.jpg',
    );
    expect(calls).toBe(1);
  });

  it('never fetches a plain http page', async () => {
    const fetch = async () => {
      throw new Error('must not be called');
    };
    expect(await findOgImage('http://news.example.ch/story', { fetch, validate: ok })).toBeNull();
  });
});

describe('the preview address', () => {
  it('is signed, so the proxy fetches only what a page asked for', () => {
    const src = previewImageSrc('https://news.example.ch/story');
    const params = new URL(src, 'https://local').searchParams;
    expect(verifyPreview(params.get('u')!, params.get('s')!)).toBe(true);
    expect(verifyPreview('https://evil.example/', params.get('s')!)).toBe(false);
  });
});
