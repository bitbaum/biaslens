/**
 * A writer's picture, made safe to publish: the type is read from the bytes
 * (never from the name or the browser's word), SVG is refused, size and
 * dimensions are capped, every piece of metadata (EXIF, GPS, camera, ICC
 * comments) is removed by re-encoding, and an animated GIF keeps its first
 * frame only. The stored name says nothing about the writer: an HMAC of the
 * account id, then a hash of the cleaned bytes.
 */
import { createHash, createHmac } from 'node:crypto';

import sharp from 'sharp';

import { KEY_PREFIX } from './s3';

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_MAX_SIDE = 8000;
export const ALT_MAX = 200;

export type UploadType = 'jpeg' | 'png' | 'webp' | 'gif';

export const UPLOAD_CONTENT_TYPE: Record<UploadType, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

const EXT: Record<UploadType, string> = { jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif' };

/** The picture's real type from its first bytes, or null for anything else (SVG, HTML, PDF…). */
export function sniffImage(bytes: Uint8Array): UploadType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (
    b.length >= 8 &&
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((value, index) => b[index] === value)
  )
    return 'png';
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  if (b.length >= 6 && (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a')) return 'gif';
  return null;
}

/** Alt text is required: 1–200 characters once trimmed, with no control characters. */
export function cleanAlt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const alt = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  return alt.length >= 1 && alt.length <= ALT_MAX ? alt : null;
}

export type Cleaned =
  | { ok: true; bytes: Buffer; type: UploadType; width: number; height: number }
  | { ok: false; reason: 'type' | 'size' | 'dimensions' | 'unreadable' };

/** Check and re-encode an upload; the result carries no metadata at all. */
export async function cleanImage(input: Uint8Array): Promise<Cleaned> {
  if (input.byteLength > UPLOAD_MAX_BYTES) return { ok: false, reason: 'size' };
  const type = sniffImage(input);
  if (!type) return { ok: false, reason: 'type' };
  try {
    // One frame only (a GIF's first); refuse decompression bombs before decoding.
    const image = sharp(input, { pages: 1, limitInputPixels: UPLOAD_MAX_SIDE * UPLOAD_MAX_SIDE });
    const meta = await image.metadata();
    const width = meta.width ?? 0;
    const height = meta.pageHeight ?? meta.height ?? 0;
    if (!width || !height) return { ok: false, reason: 'unreadable' };
    if (width > UPLOAD_MAX_SIDE || height > UPLOAD_MAX_SIDE) return { ok: false, reason: 'dimensions' };
    // rotate() applies the EXIF orientation to the pixels, so dropping EXIF loses nothing visible.
    const pipeline = image.rotate();
    const out =
      type === 'jpeg'
        ? pipeline.jpeg({ quality: 86, mozjpeg: true })
        : type === 'png'
          ? pipeline.png({ compressionLevel: 9 })
          : type === 'webp'
            ? pipeline.webp({ quality: 86 })
            : pipeline.gif();
    const { data, info } = await out.toBuffer({ resolveWithObject: true });
    return { ok: true, bytes: data, type, width: info.width, height: info.height };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}

/**
 * `biaslens/uploads/<hmac(account)[0:16]>/<sha256(bytes)[0:24]>.<ext>`: the
 * same picture from the same writer lands on the same key, and the key does
 * not reveal who the writer is.
 */
export function uploadKey(accountId: string, bytes: Uint8Array, type: UploadType, secret: string) {
  const owner = createHmac('sha256', secret).update(`upload-owner:${accountId}`).digest('hex').slice(0, 16);
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 24);
  return `${KEY_PREFIX}uploads/${owner}/${hash}.${EXT[type]}`;
}
