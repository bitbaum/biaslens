import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { getSession } from '@/lib/auth';
import { KEY_PREFIX, mediaBucket, type MediaBucket } from '@/lib/media/s3';
import {
  cleanAlt,
  cleanImage,
  UPLOAD_CONTENT_TYPE,
  UPLOAD_MAX_BYTES,
  uploadKey,
} from '@/lib/media/upload';
import { mediaUrl } from '@/lib/media/url';

const hourly = slidingWindow({ limit: 10, windowMs: 60 * 60_000 });
const daily = slidingWindow({ limit: 20, windowMs: 24 * 60 * 60_000 });

const REFUSALS = {
  type: 'Only JPEG, PNG, WebP or GIF pictures can be added.',
  size: 'The picture is larger than 5 MB.',
  dimensions: 'The picture is larger than 8000 by 8000 pixels.',
  unreadable: 'The picture could not be read.',
} as const;

function refuse(status: number, code: string, message: string, headers?: Record<string, string>) {
  return Response.json({ ok: false, error: { code, message } }, { status, headers });
}

export interface UploadDeps {
  session: () => Promise<{ user: { id: string } } | null>;
  bucket: () => MediaBucket | null;
  secret: () => string | undefined;
}

const DEFAULT_DEPS: UploadDeps = {
  session: () => getSession(),
  bucket: () => mediaBucket(),
  secret: () => process.env.BETTER_AUTH_SECRET,
};

/**
 * A signed-in writer adds a picture to an article: `file` and `alt` as form
 * data. Answers `{ url, key, width, height }`; the editor writes
 * `![alt](url)` at the cursor. 503 while the picture store is not set up.
 */
export async function handleUpload(
  request: Request,
  deps: UploadDeps = DEFAULT_DEPS,
): Promise<Response> {
  const session = await deps.session().catch(() => null);
  if (!session) return refuse(401, 'sign_in', 'Sign in to add a picture.');
  const bucket = deps.bucket();
  const secret = deps.secret();
  if (!bucket || !secret)
    return refuse(503, 'not_configured', 'Image upload is not switched on yet.');

  const who = 'upload:' + session.user.id;
  const hour = hourly.check(who);
  if (!hour.allowed)
    return refuse(
      429,
      'rate_limited',
      'Ten pictures an hour is the limit. Try again later.',
      toHeaders(hour),
    );
  const day = daily.check(who);
  if (!day.allowed)
    return refuse(
      429,
      'rate_limited',
      'Twenty pictures a day is the limit. Try again tomorrow.',
      toHeaders(day),
    );

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > UPLOAD_MAX_BYTES + 64 * 1024) return refuse(413, 'too_large', REFUSALS.size);
  const form = await request.formData().catch(() => null);
  const file = form?.get('file');
  if (!form || !(file instanceof Blob)) return refuse(400, 'no_file', 'Choose a picture to add.');
  const alt = cleanAlt(form.get('alt'));
  if (!alt) return refuse(400, 'alt', 'Describe the picture in 1 to 200 characters.');
  if (file.size > UPLOAD_MAX_BYTES) return refuse(413, 'too_large', REFUSALS.size);

  const cleaned = await cleanImage(new Uint8Array(await file.arrayBuffer()));
  if (!cleaned.ok)
    return refuse(cleaned.reason === 'size' ? 413 : 415, cleaned.reason, REFUSALS[cleaned.reason]);

  const key = uploadKey(session.user.id, cleaned.bytes, cleaned.type, secret);
  try {
    await bucket.put(key, cleaned.bytes, UPLOAD_CONTENT_TYPE[cleaned.type]);
  } catch (error) {
    console.error('BiasLens upload failed', error instanceof Error ? error.message : '');
    return refuse(502, 'store_failed', 'The picture could not be stored. Try again.');
  }
  const relative = key.slice(KEY_PREFIX.length);
  return Response.json({
    ok: true,
    url: mediaUrl(relative),
    key,
    width: cleaned.width,
    height: cleaned.height,
    alt,
  });
}
