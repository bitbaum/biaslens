import { probeByokKey } from '@bitbaum/ai-kit/byok-probe';
import { byokVendor } from '@bitbaum/ai-kit/byok';
import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 20, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/**
 * POST /api/ai/own-model { vendor, apiKey } → is the key accepted, and which
 * models can it use. The key is sent on to its vendor (a closed list of hosts
 * in ai-kit, never an address from the request) and nowhere else: not stored,
 * not logged, not echoed.
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  const limit = limiter.check('own-model:' + clientIp(request.headers));
  const headers = {
    ...Object.fromEntries(new Headers(toHeaders(limit))),
    'cache-control': 'no-store',
  };
  if (!limit.allowed) return fail('Too many key checks this hour. Try again later.', 429, headers);
  let body: unknown;
  try {
    body = await readBoundedJson(request, 4_000);
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('Request body is too large.', 413, headers)
      : fail('Request body must be JSON.', 400, headers);
  }
  const { vendor, apiKey } = (body ?? {}) as { vendor?: unknown; apiKey?: unknown };
  if (typeof vendor !== 'string' || !byokVendor(vendor))
    return fail('Unknown vendor.', 400, headers);
  if (typeof apiKey !== 'string' || apiKey.length < 8 || apiKey.length > 400 || /\s/.test(apiKey))
    return fail('That does not look like an API key.', 400, headers);
  const probe = await probeByokKey(vendor, apiKey);
  return Response.json(
    {
      ok: true,
      probe: {
        ok: probe.ok,
        message: probe.message,
        models: probe.models.slice(0, 60),
        suggested: probe.suggested,
      },
    },
    { headers },
  );
}
