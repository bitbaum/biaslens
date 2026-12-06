#!/usr/bin/env node
/**
 * Put the rendered site photographs in the fleet bucket, under biaslens/site/.
 *   node scripts/media-upload.mjs [outDir] [--dry-run]
 * Reads PHOTOS_S3_ENDPOINT, PHOTOS_S3_BUCKET, PHOTOS_S3_ACCESS_KEY_ID and
 * PHOTOS_S3_SECRET_ACCESS_KEY from the environment and prints none of them.
 * Run where those are set (the deploy host), not from a development lane.
 */
import { join } from 'node:path';

import { MEDIA_ENV_NAMES, mediaSettings, s3Bucket } from '../src/lib/media/s3.ts';
import { uploadDir } from './media-lib.mjs';

const root = new URL('..', import.meta.url).pathname;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const outDir = args.find((arg) => !arg.startsWith('--')) ?? join(root, '.media-out');
const settings = mediaSettings(process.env);
if (!settings) {
  console.error(`Set ${MEDIA_ENV_NAMES.join(', ')} first.`);
  process.exit(1);
}
const result = await uploadDir(s3Bucket(settings), outDir, { dryRun, log: console.log });
console.log(`${result.uploaded} ${dryRun ? 'to put' : 'put'}, ${result.skipped} already there.`);
