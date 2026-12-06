import { clientIp, slidingWindow } from '@bitbaum/limitkit';

import {
  findOgImage,
  guardedGet,
  httpsUrl,
  IMAGE_BYTES,
  PREVIEW_IMAGE_TYPES,
  readCapped,
} from '@/lib/preview/og-image';
import { verifyPreview } from '@/lib/preview/sign';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 240, windowMs: 60 * 60_000 });

/**
 * GET /api/preview-image?u=<article link>&s=<signature> → the picture the
 * publisher names for that article (its link preview), passed through and
 * cached by the browser for an hour; never stored here. Only links a page of
 * this app signed are served (`lib/preview/sign.ts`). Any failure is an empty 204,
 * and the card shows its typographic tile.
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const page = httpsUrl(params.get('u'));
  // No picture is not an error the browser should log: 204, and the card shows its tile.
  const none = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  if (!page || !verifyPreview(page, params.get('s') ?? '')) return none();
  if (!limiter.check('preview-image:' + clientIp(request.headers)).allowed) return none();

  const image = await findOgImage(page);
  if (!image) return none();
  const response = await guardedGet(image, 'image/avif,image/webp,image/jpeg,image/png,image/*');
  const type = (response?.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (!response || !PREVIEW_IMAGE_TYPES.test(type)) {
    await response?.body?.cancel().catch(() => undefined);
    return none();
  }
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > IMAGE_BYTES) {
    await response.body?.cancel().catch(() => undefined);
    return none();
  }
  const bytes = await readCapped(response, IMAGE_BYTES, false);
  if (!bytes) return none();
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': type,
      'content-length': String(bytes.byteLength),
      'cache-control': 'public, max-age=3600',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  });
}
