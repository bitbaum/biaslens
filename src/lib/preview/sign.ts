/**
 * Only links this server put on a page get a picture through
 * `/api/preview-image`: the page signs each article link with a key that
 * lives in this process's memory, and the route checks the signature. So the
 * route is not an open image proxy, and no secret needs configuring (a
 * restart only means the next page render signs again).
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const store = globalThis as unknown as { __previewKey?: Buffer };
const key = () => (store.__previewKey ??= randomBytes(32));

export function signPreview(url: string): string {
  return createHmac('sha256', key()).update(url).digest('base64url').slice(0, 22);
}

export function verifyPreview(url: string, signature: string): boolean {
  const expected = Buffer.from(signPreview(url));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** The address of a headline's picture, for an <img>. */
export function previewImageSrc(url: string): string {
  return `/api/preview-image?u=${encodeURIComponent(url)}&s=${signPreview(url)}`;
}
