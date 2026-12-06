import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';

import type { MediaBucket } from './s3';
import { cleanAlt, cleanImage, sniffImage, uploadKey, UPLOAD_MAX_BYTES } from './upload';
import { handleUpload, type UploadDeps } from './upload-handler';

vi.mock('@/lib/auth', () => ({ getSession: async () => null }));

const png = (width = 40, height = 30) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } })
    .png()
    .toBuffer();

const jpegWithExif = () =>
  sharp({ create: { width: 64, height: 48, channels: 3, background: { r: 10, g: 120, b: 200 } } })
    .jpeg()
    .withExif({ IFD0: { Make: 'SecretCam', Artist: 'Jane Writer' }, IFD3: { GPSLatitudeRef: 'N' } })
    .toBuffer();

function fakeBucket() {
  const puts: { key: string; bytes: Uint8Array; type: string }[] = [];
  const bucket: MediaBucket = {
    get: async () => null,
    head: async () => null,
    put: async (key, bytes, type) => {
      puts.push({ key, bytes, type });
    },
  };
  return { bucket, puts };
}

function deps(
  over: Partial<UploadDeps> = {},
  userId = 'user-1',
): UploadDeps & { puts: ReturnType<typeof fakeBucket>['puts'] } {
  const { bucket, puts } = fakeBucket();
  return {
    session: async () => ({ user: { id: userId } }),
    bucket: () => bucket,
    secret: () => 'test-secret',
    puts,
    ...over,
  };
}

function request(file: Blob | null, alt: string | null = 'A red square') {
  const form = new FormData();
  if (file) form.set('file', file, 'picture');
  if (alt !== null) form.set('alt', alt);
  return new Request('http://localhost/api/images/upload', { method: 'POST', body: form });
}

describe('sniffImage', () => {
  it('reads the type from the bytes and refuses SVG and HTML', async () => {
    expect(sniffImage(await png())).toBe('png');
    expect(sniffImage(await jpegWithExif())).toBe('jpeg');
    expect(sniffImage(new TextEncoder().encode('GIF89a......'))).toBe('gif');
    expect(
      sniffImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).toBeNull();
    expect(
      sniffImage(new TextEncoder().encode('<!doctype html><script>alert(1)</script>')),
    ).toBeNull();
  });
});

describe('cleanImage', () => {
  it('removes every piece of metadata', async () => {
    const input = await jpegWithExif();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    const out = await cleanImage(input);
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    const meta = await sharp(out.bytes).metadata();
    expect(meta.exif).toBeUndefined();
    expect(out.bytes.includes(Buffer.from('SecretCam'))).toBe(false);
    expect([out.width, out.height]).toEqual([64, 48]);
  });

  it('keeps the first frame of an animated GIF only', async () => {
    const frame = (background: string) =>
      sharp({ create: { width: 20, height: 20, channels: 3, background } })
        .png()
        .toBuffer();
    const animated = await sharp([await frame('red'), await frame('blue')], {
      join: { animated: true },
    })
      .gif()
      .toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2);
    const out = await cleanImage(animated);
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect((await sharp(out.bytes).metadata()).pages ?? 1).toBe(1);
      expect([out.width, out.height]).toEqual([20, 20]);
    }
  });

  it('refuses a file over 5 MB before reading it, and a picture over 8000 pixels', async () => {
    expect(await cleanImage(new Uint8Array(UPLOAD_MAX_BYTES + 1))).toEqual({
      ok: false,
      reason: 'size',
    });
    const wide = await sharp({
      create: { width: 8001, height: 2, channels: 3, background: 'white' },
    })
      .png()
      .toBuffer();
    expect(await cleanImage(wide)).toEqual({ ok: false, reason: 'dimensions' });
  });

  it('refuses an HTML file that calls itself a PNG', async () => {
    const fake = new TextEncoder().encode('<html><body>not a picture</body></html>');
    expect(await cleanImage(fake)).toEqual({ ok: false, reason: 'type' });
  });
});

describe('uploadKey', () => {
  it('names the object by an HMAC of the account and a hash of the bytes', () => {
    const bytes = new TextEncoder().encode('same bytes');
    const key = uploadKey('user-1', bytes, 'png', 'test-secret');
    expect(key).toMatch(/^biaslens\/uploads\/[0-9a-f]{16}\/[0-9a-f]{24}\.png$/);
    expect(key).not.toContain('user-1');
    expect(uploadKey('user-1', bytes, 'png', 'test-secret')).toBe(key);
    expect(uploadKey('user-2', bytes, 'png', 'test-secret')).not.toBe(key);
  });
});

describe('cleanAlt', () => {
  it('requires 1 to 200 characters', () => {
    expect(cleanAlt('  ')).toBeNull();
    expect(cleanAlt('x'.repeat(201))).toBeNull();
    expect(cleanAlt(' A press room\n')).toBe('A press room');
  });
});

describe('POST /api/images/upload', () => {
  it('asks a signed-out visitor to sign in', async () => {
    const res = await handleUpload(
      request(new Blob([await png()])),
      deps({ session: async () => null }),
    );
    expect(res.status).toBe(401);
  });

  it('says plainly when the picture store is not switched on', async () => {
    const res = await handleUpload(request(new Blob([await png()])), deps({ bucket: () => null }));
    expect(res.status).toBe(503);
    expect((await res.json()).error.message).toBe('Image upload is not switched on yet.');
  });

  it('requires alt text', async () => {
    const res = await handleUpload(request(new Blob([await png()]), ''), deps());
    expect(res.status).toBe(400);
  });

  it('refuses HTML posing as a picture', async () => {
    const res = await handleUpload(
      request(new Blob(['<html>hi</html>'], { type: 'image/png' })),
      deps(),
    );
    expect(res.status).toBe(415);
  });

  it('stores a clean picture and answers url, key and size', async () => {
    const d = deps();
    const res = await handleUpload(request(new Blob([await png(40, 30)])), d);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.key).toMatch(/^biaslens\/uploads\/[0-9a-f]{16}\/[0-9a-f]{24}\.png$/);
    expect(body.url).toBe('/media/' + body.key.slice('biaslens/'.length));
    expect([body.width, body.height]).toEqual([40, 30]);
    expect(d.puts).toHaveLength(1);
    expect(d.puts[0]!.type).toBe('image/png');
  });

  it('stops at ten pictures an hour', async () => {
    const d = deps({}, 'busy-writer');
    const picture = await png();
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++)
      statuses.push((await handleUpload(request(new Blob([picture])), d)).status);
    expect(statuses.slice(0, 10).every((s) => s === 200)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
