import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import { checkClaim, claimAddresses, isDeceased, sameAddress } from '@/lib/claims/proof';
import {
  claimOf,
  getClaim,
  noteCheck,
  revokeClaim,
  startClaim,
  verifiedClaim,
  verifyClaim,
  type StoredClaim,
} from '@/lib/claims/store';
import { db } from '@/lib/db/client';
import { getProfile, QID } from '@/lib/entities/store';
import { getEntities } from '@/lib/entities/wikidata';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Each check reads Wikidata and X or a website: a few an hour per account is plenty.
const limiter = slidingWindow({ limit: 20, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit, extra?: object) =>
  Response.json({ ok: false, error: { message, ...extra } }, { status, headers });

/** What the claiming account sees of its own claim. */
const view = (claim: StoredClaim) => ({
  id: claim.id,
  qid: claim.qid,
  state: claim.state,
  method: claim.method,
  address: claim.address,
  addressSource: claim.addressSource,
  code: claim.code,
  checkNote: claim.checkNote,
  proofUrl: claim.proofUrl,
});

async function record(qid: string) {
  try {
    return (await getEntities([qid], 'en'))[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * POST /api/profile/claim
 *   { action: 'start', qid, address? }   begin, or move to another listed address
 *   { action: 'check', id, postLink? }   read the code back; verifies or says why not
 *   { action: 'revoke', id }             withdraw (pending) or release (verified)
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  if (!process.env.DATABASE_URL) return fail('Profiles are not stored on this server yet.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in to claim a profile.', 401);
  const limit = limiter.check('claim:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed)
    return fail('Too many checks this hour. Your claim is kept; try again later.', 429, headers);

  let body: Record<string, unknown>;
  try {
    body = (await readBoundedJson(request, 4_000)) as Record<string, unknown>;
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('Request body is too large.', 413, headers)
      : fail('Request body must be JSON.', 400, headers);
  }
  const text = (value: unknown, max: number) =>
    typeof value === 'string' && value.length <= max ? value.trim() : null;

  if (body.action === 'start') {
    const qid = text(body.qid, 20);
    if (!qid || !QID.test(qid)) return fail('Unknown profile.', 400, headers);
    if (!(await getProfile(db, qid))) return fail('Unknown profile.', 404, headers);
    const holder = await verifiedClaim(db, qid);
    if (holder && holder.accountId !== user.id)
      return fail('This profile is already held.', 409, headers, { reason: 'taken' });
    const entity = await record(qid);
    if (!entity)
      return fail('Wikidata could not be read just now. Try again in a few minutes.', 502, headers);
    if (isDeceased(entity))
      return fail(
        'The public record gives a date of death; this profile cannot be claimed.',
        409,
        headers,
        {
          reason: 'deceased',
        },
      );
    const addresses = claimAddresses(entity);
    const wanted = text(body.address, 400);
    const address = wanted
      ? addresses.find((item) => sameAddress(item.address) === sameAddress(wanted))
      : null;
    if (wanted && !address)
      return fail('The public record does not list that address.', 400, headers);
    if (!wanted && addresses.length)
      return fail('Choose one of the listed addresses.', 400, headers);
    const claim = await startClaim(db, { qid, accountId: user.id, address: address ?? null });
    return Response.json({ ok: true, claim: view(claim) }, { headers });
  }

  const id = text(body.id, 40);
  const claim = id ? await getClaim(db, id) : null;
  // Someone else's claim is as unknown as one that does not exist.
  if (!claim || claim.accountId !== user.id) return fail('Unknown claim.', 404, headers);

  if (body.action === 'revoke') {
    await revokeClaim(db, claim.id, user.id);
    return Response.json({ ok: true, claim: null }, { headers });
  }

  if (body.action === 'check') {
    if (claim.state !== 'pending')
      return Response.json({ ok: true, claim: view(claim) }, { headers });
    const result = await checkClaim({
      qid: claim.qid,
      method: claim.method,
      address: claim.address,
      code: claim.code,
      postLink: text(body.postLink, 300),
      entity: await record(claim.qid),
    });
    if (!result.ok) {
      await noteCheck(db, claim.id, result.note);
    } else if (!(await verifyClaim(db, claim.id, result.proofUrl))) {
      return fail('This profile is already held.', 409, headers, { reason: 'taken' });
    }
    const after = await claimOf(db, claim.qid, user.id);
    return Response.json({ ok: true, claim: after ? view(after) : null }, { headers });
  }

  return fail('Unknown action.', 400, headers);
}
