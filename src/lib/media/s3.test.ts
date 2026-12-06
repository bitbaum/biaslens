import { existsSync } from 'node:fs';
import { join } from 'node:path';

import CREDITS from '@/lib/content/photos.json';
import { describe, expect, it } from 'vitest';

import { PHOTO_IDS, bucketSources, photo, photoOfKey, variantKey } from '@/lib/content/photos';

import { mediaSettings, s3Bucket, signRequest } from './s3';
import { mediaPublicBase, mediaUrl } from './url';

const SETTINGS = {
  endpoint: 'https://abc123.r2.cloudflarestorage.com',
  bucket: 'photos',
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  region: 'auto',
};

describe('signRequest (AWS Signature Version 4, path style)', () => {
  it('matches a vector computed by an independent implementation', () => {
    const signed = signRequest(
      SETTINGS,
      'GET',
      'biaslens/site/press-room/640.webp',
      {},
      new Date('2013-05-24T00:00:00Z'),
    );
    expect(signed.url).toBe(
      'https://abc123.r2.cloudflarestorage.com/photos/biaslens/site/press-room/640.webp',
    );
    expect(signed.headers['x-amz-date']).toBe('20130524T000000Z');
    expect(signed.headers.authorization).toBe(
      'AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/auto/s3/aws4_request,' +
        'SignedHeaders=host;x-amz-content-sha256;x-amz-date,' +
        'Signature=a454628525ea85fd3845694912488ea98b91849409e7607627408a02cb2ffb27',
    );
    expect(signed.headers).not.toHaveProperty('host');
  });

  it('needs all four names before it has a bucket', () => {
    expect(mediaSettings({ PHOTOS_S3_ENDPOINT: 'https://x', PHOTOS_S3_BUCKET: 'b' })).toBeNull();
    expect(
      mediaSettings({
        PHOTOS_S3_ENDPOINT: 'https://x/',
        PHOTOS_S3_BUCKET: 'b',
        PHOTOS_S3_ACCESS_KEY_ID: 'k',
        PHOTOS_S3_SECRET_ACCESS_KEY: 's',
      }),
    ).toMatchObject({ endpoint: 'https://x', region: 'auto' });
  });
});

describe('s3Bucket', () => {
  it('reads with a signed GET and treats 404 as absent; refuses keys outside the app', async () => {
    const calls: { url: string; init?: RequestInit }[] = [];
    const bucket = s3Bucket(SETTINGS, async (url, init) => {
      calls.push({ url, init });
      return url.endsWith('missing.webp')
        ? new Response('no', { status: 404 })
        : new Response('bytes', {
            headers: { 'content-type': 'image/webp', 'content-length': '5' },
          });
    });
    expect(await bucket.get('biaslens/site/missing.webp')).toBeNull();
    const found = await bucket.get('biaslens/site/x.webp');
    expect(found).toMatchObject({ contentType: 'image/webp', length: 5 });
    expect(new Headers(calls[1]!.init!.headers).get('authorization')).toMatch(/^AWS4-HMAC-SHA256 /);
    await expect(bucket.get('other-app/secret.webp')).rejects.toThrow();
    await expect(bucket.get('biaslens/../other/x')).rejects.toThrow();
  });

  it('writes with an immutable cache and a content hash', async () => {
    let seen: Headers | null = null;
    const bucket = s3Bucket(SETTINGS, async (_url, init) => {
      seen = new Headers(init!.headers);
      return new Response(null, { status: 200 });
    });
    await bucket.put('biaslens/uploads/a/b.png', new Uint8Array([1, 2, 3]), 'image/png');
    expect(seen!.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect(seen!.get('content-md5')).toBe('Uonfc331cyb83SJZevsfrA==');
  });
});

describe('mediaUrl', () => {
  it('streams through the app until the bucket has a public https address', () => {
    expect(mediaUrl('site/press-room/640.webp', {})).toBe('/media/site/press-room/640.webp');
    expect(
      mediaUrl('site/press-room/640.webp', { MEDIA_PUBLIC_BASE: 'https://media.example.ch/' }),
    ).toBe('https://media.example.ch/biaslens/site/press-room/640.webp');
  });

  it('ignores a public base that is not plain https', () => {
    expect(mediaPublicBase({ MEDIA_PUBLIC_BASE: 'http://media.example.ch' })).toBeNull();
    expect(mediaPublicBase({ MEDIA_PUBLIC_BASE: 'https://u:p@media.example.ch' })).toBeNull();
    expect(() => mediaUrl('../etc/passwd', {})).toThrow();
  });
});

describe('the photo registry', () => {
  it('credits every photograph and ships its file', () => {
    for (const id of PHOTO_IDS) {
      const p = photo(id);
      expect(p.author, id).toBeTruthy();
      expect(p.license, id).toBeTruthy();
      expect(p.source, id).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
      const file = (CREDITS as Record<string, { file: string }>)[id]!.file;
      expect(existsSync(join(__dirname, '..', '..', 'assets', 'photos', file)), id).toBe(true);
    }
  });

  it('names variants by photo, width and format, and maps a key back', () => {
    const key = variantKey('pressRoom', 1280, 'avif');
    expect(photoOfKey(key)).toBe('pressRoom');
    expect(photoOfKey('uploads/abc/def.png')).toBeNull();
    expect(bucketSources('pressRoom', {})).toBeNull();
  });
});
