/**
 * The address of a picture in the bucket.
 *
 * The bucket has no public address yet (Platform sets one up once). Until
 * `MEDIA_PUBLIC_BASE` names it, every picture streams from the bucket through
 * this app's `/media/<key>` route; the day it is set, the same call returns
 * the public address and nothing else changes.
 *
 * `key` is relative to this app's prefix: `site/press-room/1280.webp`, never
 * `biaslens/site/...`.
 */
import { KEY_PREFIX } from './s3';

type Env = Record<string, string | undefined>;

/** The bucket's public origin (https, no trailing slash), or null. */
export function mediaPublicBase(env: Env = process.env): string | null {
  const raw = env.MEDIA_PUBLIC_BASE?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
      return null;
    return url.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/** A relative key that cannot climb out of this app's prefix. */
export function isMediaKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length < 300 &&
    /^[a-z0-9][a-z0-9/_.-]*$/i.test(key) &&
    !key.split('/').some((part) => part === '' || part === '.' || part === '..')
  );
}

export function mediaUrl(key: string, env: Env = process.env): string {
  if (!isMediaKey(key)) throw new Error('media: not a media key');
  const base = mediaPublicBase(env);
  return base ? `${base}/${KEY_PREFIX}${key}` : `/media/${key}`;
}
