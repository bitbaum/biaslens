/**
 * Every photograph on the site, with who made it and under what licence.
 *
 * One list, so the credits on /about cannot miss a picture a page uses: a page
 * takes its photograph from here. All are public domain, each source page was
 * opened on Wikimedia Commons (6 Dec 2026) and is linked below. The words a
 * screen reader hears are in the message files (`site.photos.<id>`), in the
 * reader's language.
 *
 * Where a picture is served from: the small source committed next to the code
 * (`src/assets/photos`, under 300 KB each) when the app has no bucket; with
 * the fleet bucket (`PHOTOS_S3_*`), the variants `scripts/media-render.mjs`
 * renders and `scripts/media-upload.mjs` puts at `biaslens/site/<id>/<width>.<ext>`
 * (served by `mediaUrl`). A variant's key never changes, so a new picture gets
 * a new id rather than new bytes under an old one.
 */
import type { StaticImageData } from 'next/image';

import linotype from '@/assets/photos/linotype.webp';
import monkBySea from '@/assets/photos/monk-by-the-sea.webp';
import newspaperReader from '@/assets/photos/newspaper-reader.webp';
import pressRoom from '@/assets/photos/press-room.webp';
import readingRoom from '@/assets/photos/reading-room.webp';
import subscribers from '@/assets/photos/subscribers.webp';

import { mediaSettings } from '@/lib/media/s3';
import { mediaPublicBase, mediaUrl } from '@/lib/media/url';

import CREDITS from './photos.json';

export type PhotoId = keyof typeof CREDITS;

export interface Photo {
  id: PhotoId;
  image: StaticImageData;
  title: string;
  author: string;
  year: string;
  license: string;
  source: string;
  /** CSS object-position: which part survives a narrow screen. */
  position: string;
}

const IMAGES: Record<PhotoId, StaticImageData> = {
  pressRoom,
  linotype,
  readingRoom,
  subscribers,
  newspaperReader,
  monkBySea,
};

export const PHOTO_IDS = Object.keys(CREDITS) as PhotoId[];

export function photo(id: PhotoId): Photo {
  const credit = CREDITS[id];
  return {
    id,
    image: IMAGES[id],
    title: credit.title,
    author: credit.author,
    year: credit.year,
    license: credit.license,
    source: credit.source,
    position: credit.position,
  };
}

/** The widths rendered for the bucket; a variant wider than its source is not made. */
export const VARIANT_WIDTHS = [640, 1280, 1920] as const;
export const VARIANT_FORMATS = ['avif', 'webp'] as const;

/** The bucket key (relative to the app's prefix) of one rendered variant. */
export function variantKey(id: PhotoId, width: number, format: 'avif' | 'webp'): string {
  return `site/${id}/${width}.${format}`;
}

type Env = Record<string, string | undefined>;

/** Whether pictures come from the bucket: it is configured, or has a public address. */
export function photosFromBucket(env: Env = process.env): boolean {
  return !!mediaPublicBase(env) || !!mediaSettings(env);
}

export interface PhotoSources {
  avif: string;
  webp: string;
  /** The middle width, for the <img> itself. */
  fallback: string;
}

/** srcset strings for the bucket's variants, or null when pictures are local. */
export function bucketSources(id: PhotoId, env: Env = process.env): PhotoSources | null {
  if (!photosFromBucket(env)) return null;
  const set = (format: 'avif' | 'webp') =>
    VARIANT_WIDTHS.map((w) => `${mediaUrl(variantKey(id, w, format), env)} ${w}w`).join(', ');
  return {
    avif: set('avif'),
    webp: set('webp'),
    fallback: mediaUrl(variantKey(id, 1280, 'webp'), env),
  };
}

/** The photograph a bucket key belongs to, so /media can fall back to the local source. */
export function photoOfKey(key: string): PhotoId | null {
  const match = /^site\/([A-Za-z]+)\/\d+\.(?:avif|webp)$/.exec(key);
  return match && match[1] in CREDITS ? (match[1] as PhotoId) : null;
}
