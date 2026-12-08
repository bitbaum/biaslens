import { photo, photoOfKey } from '@/lib/content/photos';
import { IMMUTABLE, KEY_PREFIX, mediaBucket } from '@/lib/media/s3';
import { isMediaKey } from '@/lib/media/url';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const IMAGE_TYPES = /^image\/(?:avif|webp|jpeg|png|gif)$/;

/**
 * GET /media/<key> → one picture from the fleet bucket (`biaslens/<key>`),
 * streamed with a year-long immutable cache: a key never gets new bytes. This
 * is how pictures are served until the bucket has a public address
 * (`MEDIA_PUBLIC_BASE`, see `src/lib/media/url.ts`).
 *
 * A site photograph the bucket does not hold (not uploaded yet, or no bucket
 * at all) redirects to the source bundled with the app, so a page never shows
 * a broken image. Anything else that is missing is a plain 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  if (!isMediaKey(key)) return new Response('Not found.', { status: 404 });
  const local = () => {
    const id = photoOfKey(key);
    return id
      ? new Response(null, {
          status: 307,
          headers: { location: photo(id).image.src, 'cache-control': 'no-store' },
        })
      : new Response('Not found.', { status: 404 });
  };
  const bucket = mediaBucket();
  if (!bucket) return local();
  try {
    const object = await bucket.get(KEY_PREFIX + key);
    if (!object || !object.body || !IMAGE_TYPES.test(object.contentType)) return local();
    const headers: Record<string, string> = {
      'content-type': object.contentType,
      'cache-control': IMMUTABLE,
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    };
    if (object.length !== null) headers['content-length'] = String(object.length);
    if (object.etag) headers.etag = object.etag;
    return new Response(object.body, { headers });
  } catch (error) {
    console.error('media: read failed', error instanceof Error ? error.message.slice(0, 120) : '');
    return local();
  }
}
