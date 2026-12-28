import { ask, freeChain, usableChain } from '@bitbaum/ai-kit';
import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { APP, REMEMBER } from '@/lib/ai/app';
import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { requireUser } from '@/lib/auth';
import { featureEnabled } from '@/lib/config/features';
import { MODEL_TEXT_LIMIT, namesMessages, parseNames } from '@/lib/first-person/model';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const limiter = slidingWindow({ limit: 30, windowMs: 60 * 60_000 });
const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/**
 * The model's half of the pre-publish check for a first-person account
 * (behind FEATURE_FIRST_PERSON; 404 while it is off). Body: { ai: true, text }; without `ai: true` nothing is sent on.
 * Returns the people and businesses a free model found; the browser keeps
 * only names that are in the text and adds them to its own rule-based check,
 * which works without this route. Nothing is stored.
 */
export async function POST(request: Request) {
  if (!featureEnabled('firstPerson')) return new Response(null, { status: 404 });
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    return fail('Send application/json.', 415);
  const auth = await requireUser(request);
  if (auth.response) return auth.response;
  const limit = limiter.check('first-person-check:' + (auth.user.id || clientIp(request.headers)));
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Check limit reached for this hour.', 429, headers);
  let body: unknown;
  try {
    body = await readBoundedJson(request, 120_000);
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('The text is too large to send.', 413, headers)
      : fail('Request body must be JSON.', 400, headers);
  }
  // Text goes to a model only when the writer asked for it with the toggle.
  if ((body as { ai?: unknown } | null)?.ai !== true)
    return fail('Send ai: true to check with an AI provider.', 400, headers);
  const text = (body as { text?: unknown } | null)?.text;
  if (typeof text !== 'string' || !text.trim() || text.length > MODEL_TEXT_LIMIT * 2)
    return fail('Send the account as text.', 400, headers);
  const chain = usableChain(freeChain('BIASLENS'), process.env);
  // No model on this server: the browser's rules are the whole check.
  if (chain.length === 0)
    return Response.json({ ok: true, people: [], venues: [], model: false }, { headers });
  try {
    const response = await ask({
      app: APP,
      feature: 'first-person-check',
      priority: 'waiting',
      remember: REMEMBER,
      chain,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(45_000)]),
      timeoutMs: 25_000,
      maxTokens: 800,
      temperature: 0,
      extraBody: { response_format: { type: 'json_object' } },
      messages: namesMessages(text),
    });
    return Response.json({ ok: true, ...parseNames(response.text), model: true }, { headers });
  } catch (error) {
    console.error('BiasLens first person check failed', error instanceof Error ? error.name : '');
    return Response.json({ ok: true, people: [], venues: [], model: false }, { headers });
  }
}
