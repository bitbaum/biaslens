#!/usr/bin/env node
/**
 * Render the site photographs for the bucket into a local folder.
 *   node scripts/media-render.mjs [outDir]   (default: .media-out, git-ignored)
 * Then `node scripts/media-upload.mjs` puts them in the bucket.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import sharp from 'sharp';

import { renderPhoto } from './media-lib.mjs';

const root = new URL('..', import.meta.url).pathname;
const outDir = process.argv[2] ?? join(root, '.media-out');
const photos = JSON.parse(await readFile(join(root, 'src/lib/content/photos.json'), 'utf8'));
let count = 0;
for (const [id, entry] of Object.entries(photos)) {
  const keys = await renderPhoto(sharp, join(root, 'src/assets/photos', entry.file), id, outDir);
  count += keys.length;
  console.log(`${id}: ${keys.length} variants`);
}
console.log(`${count} files in ${outDir}`);
