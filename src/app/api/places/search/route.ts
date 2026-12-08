import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { isOutputLanguage, type OutputLanguage } from '@/lib/config/languages';
import { searchSolonPlaces } from '@/lib/places/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 120, windowMs: 15 * 60_000 });

export async function GET(request: Request) {
  const ip = clientIp(request.headers) ?? 'unknown';
  const limit = limiter.check('places:' + ip);
  const headers = toHeaders(limit);
  if (!limit.allowed) {
    return Response.json(
      { ok: false, error: { message: 'Too many searches. Try again shortly.' } },
      { status: 429, headers },
    );
  }
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').trim();
  const rawLang = url.searchParams.get('lang') ?? 'en';
  const lang: OutputLanguage = isOutputLanguage(rawLang) ? rawLang : 'en';
  if (!q) return Response.json({ ok: true, places: [] }, { headers });
  const places = await searchSolonPlaces(q, lang);
  return Response.json({ ok: true, places }, { headers });
}
