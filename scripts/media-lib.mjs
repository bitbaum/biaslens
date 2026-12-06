/**
 * The site photographs as the bucket holds them: each registry photo
 * (src/lib/content/photos.json) at 640, 1280 and 1920 px wide, in AVIF and
 * WebP, under `biaslens/site/<id>/<width>.<ext>` (the keys `variantKey`
 * names in src/lib/content/photos.ts). Never wider than the source.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';

export const WIDTHS = [640, 1280, 1920];
export const FORMATS = ['avif', 'webp'];
export const CONTENT_TYPES = { avif: 'image/avif', webp: 'image/webp' };

/** Render every variant of one photo into `outDir`; answers the keys written. */
export async function renderPhoto(sharp, sourcePath, id, outDir) {
  const input = await readFile(sourcePath);
  const { width: sourceWidth } = await sharp(input).metadata();
  const written = [];
  for (const width of WIDTHS) {
    for (const format of FORMATS) {
      const key = `biaslens/site/${id}/${width}.${format}`;
      const pipeline = sharp(input).resize({
        width: Math.min(width, sourceWidth),
        withoutEnlargement: true,
      });
      const bytes = await (
        format === 'avif'
          ? pipeline.avif({ quality: 55, effort: 4 })
          : pipeline.webp({ quality: 78 })
      ).toBuffer();
      const path = join(outDir, ...key.split('/'));
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, bytes);
      written.push(key);
    }
  }
  return written;
}

/** Every file under `dir`, as bucket keys relative to it. */
export async function keysUnder(dir) {
  const out = [];
  async function walk(here) {
    for (const entry of await readdir(here, { withFileTypes: true })) {
      const path = join(here, entry.name);
      if (entry.isDirectory()) await walk(path);
      else out.push(relative(dir, path).split(sep).join('/'));
    }
  }
  await walk(dir);
  return out.sort();
}

/**
 * Put every rendered variant the bucket does not hold yet. A key never gets
 * new bytes (the cache is immutable), so an existing key is skipped.
 */
export async function uploadDir(bucket, dir, { dryRun = false, log = () => {} } = {}) {
  const result = { uploaded: 0, skipped: 0 };
  for (const key of await keysUnder(dir)) {
    if (!key.startsWith('biaslens/site/')) continue;
    if (await bucket.head(key)) {
      result.skipped++;
      continue;
    }
    const ext = key.slice(key.lastIndexOf('.') + 1);
    if (!dryRun)
      await bucket.put(key, await readFile(join(dir, ...key.split('/'))), CONTENT_TYPES[ext]);
    log(`${dryRun ? 'would put' : 'put'} ${key}`);
    result.uploaded++;
  }
  return result;
}
