import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { afterAll, describe, expect, it } from 'vitest';

import { s3Bucket } from '../src/lib/media/s3';
import { keysUnder, renderPhoto, uploadDir } from './media-lib.mjs';

const dirs: string[] = [];
afterAll(async () => {
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

/** A bucket in memory behind the real signer: it checks every request is signed. */
function fakeS3(existing: string[] = []) {
  const objects = new Map<string, { type: string; size: number }>(
    existing.map((k) => [k, { type: 'x', size: 1 }]),
  );
  const requests: string[] = [];
  const doFetch = async (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers);
    if (!headers.get('authorization')?.startsWith('AWS4-HMAC-SHA256 Credential=TEST/'))
      return new Response('unsigned', { status: 403 });
    const key = decodeURIComponent(new URL(url).pathname.replace(/^\/photos\//, ''));
    requests.push(`${init?.method} ${key}`);
    if (init?.method === 'HEAD')
      return objects.has(key)
        ? new Response(null, { headers: { 'content-length': '1' } })
        : new Response(null, { status: 404 });
    if (init?.method === 'PUT') {
      const body = init.body as Uint8Array;
      objects.set(key, { type: headers.get('content-type') ?? '', size: body.byteLength });
      return new Response(null, { status: 200 });
    }
    return new Response(null, { status: 400 });
  };
  const bucket = s3Bucket(
    {
      endpoint: 'https://fake.r2.example',
      bucket: 'photos',
      accessKeyId: 'TEST',
      secretAccessKey: 'secret',
      region: 'auto',
    },
    doFetch,
  );
  return { bucket, objects, requests };
}

describe('media scripts', () => {
  it('render 640, 1280 and 1920 in AVIF and WebP, never wider than the source', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'media-'));
    dirs.push(dir);
    const source = join(dir, 'source.png');
    await sharp({ create: { width: 1500, height: 1000, channels: 3, background: 'grey' } })
      .png()
      .toFile(source);
    const keys = await renderPhoto(sharp, source, 'pressRoom', join(dir, 'out'));
    expect(keys).toEqual([
      'biaslens/site/pressRoom/640.avif',
      'biaslens/site/pressRoom/640.webp',
      'biaslens/site/pressRoom/1280.avif',
      'biaslens/site/pressRoom/1280.webp',
      'biaslens/site/pressRoom/1920.avif',
      'biaslens/site/pressRoom/1920.webp',
    ]);
    const largest = await sharp(join(dir, 'out', 'biaslens/site/pressRoom/1920.webp')).metadata();
    expect(largest.width).toBe(1500);
    expect(await keysUnder(join(dir, 'out'))).toHaveLength(6);
  });

  it('upload what the bucket lacks, signed, with the right type, and skip the rest', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'media-'));
    dirs.push(dir);
    const source = join(dir, 'source.png');
    await sharp({ create: { width: 700, height: 400, channels: 3, background: 'grey' } })
      .png()
      .toFile(source);
    await renderPhoto(sharp, source, 'linotype', join(dir, 'out'));
    const s3 = fakeS3(['biaslens/site/linotype/640.avif']);
    const result = await uploadDir(s3.bucket, join(dir, 'out'));
    expect(result).toEqual({ uploaded: 5, skipped: 1 });
    expect(s3.objects.get('biaslens/site/linotype/640.webp')?.type).toBe('image/webp');
    expect(s3.objects.get('biaslens/site/linotype/1920.avif')?.type).toBe('image/avif');
    const again = await uploadDir(s3.bucket, join(dir, 'out'));
    expect(again).toEqual({ uploaded: 0, skipped: 6 });
  });

  it('a dry run puts nothing', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'media-'));
    dirs.push(dir);
    const source = join(dir, 'source.png');
    await sharp({ create: { width: 700, height: 400, channels: 3, background: 'grey' } })
      .png()
      .toFile(source);
    await renderPhoto(sharp, source, 'linotype', join(dir, 'out'));
    const s3 = fakeS3();
    expect(await uploadDir(s3.bucket, join(dir, 'out'), { dryRun: true })).toEqual({
      uploaded: 6,
      skipped: 0,
    });
    expect(s3.requests.some((r) => r.startsWith('PUT'))).toBe(false);
  });
});
