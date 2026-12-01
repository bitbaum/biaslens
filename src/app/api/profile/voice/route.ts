import { slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { getSession } from '@/lib/auth';
import {
  NotOwner,
  publishOwnAnswer,
  setApproval,
  setAutoPublish,
  statePosition,
  withdrawPosition,
} from '@/lib/claims/voice';
import { db } from '@/lib/db/client';
import { getProfile, PROFILE_ID } from '@/lib/entities/store';
import { PUBLIC_ID } from '@/lib/reports/public-id';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = slidingWindow({ limit: 120, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit) =>
  Response.json({ ok: false, error: { message } }, { status, headers });

/**
 * POST /api/profile/voice — what the verified holder of a profile does with it.
 *   { action: 'approve' | 'unapprove', rewriteId }
 *   { action: 'autopublish', qid, on }   (an own profile: its AI voice publishes without asking)
 *   { action: 'answer', qid, reportId, title, text }   their own answer, no model
 *   { action: 'withdraw-position', positionId }
 *   { action: 'state', qid, text }   a position in their own words, written or dictated
 * Every effect is checked against the holder's verified claim in `lib/claims/voice.ts`.
 * Changing a simulation by voice goes through `POST /api/rewrite` (`correction`).
 */
export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  if (!process.env.DATABASE_URL) return fail('Profiles are not stored on this server yet.', 503);
  const user = (await getSession().catch(() => null))?.user ?? null;
  if (!user) return fail('Sign in first.', 401);
  const limit = limiter.check('voice:' + user.id);
  const headers = toHeaders(limit);
  if (!limit.allowed) return fail('Too many changes this hour. Try again later.', 429, headers);

  let body: Record<string, unknown>;
  try {
    body = (await readBoundedJson(request, 40_000)) as Record<string, unknown>;
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('Request body is too large.', 413, headers)
      : fail('Request body must be JSON.', 400, headers);
  }
  const text = (value: unknown, max: number) =>
    typeof value === 'string' && value.trim().length <= max ? value.trim() : null;

  try {
    if (body.action === 'approve' || body.action === 'unapprove') {
      const rewriteId = text(body.rewriteId, 20);
      if (!rewriteId || !PUBLIC_ID.test(rewriteId)) return fail('Unknown text.', 400, headers);
      const label = await setApproval(db, {
        accountId: user.id,
        rewriteId,
        approved: body.action === 'approve',
      });
      return Response.json({ ok: true, label }, { headers });
    }
    if (body.action === 'autopublish') {
      const qid = text(body.qid, 20);
      if (!qid || !PROFILE_ID.test(qid) || typeof body.on !== 'boolean')
        return fail('Say which profile, and whether to publish without asking.', 400, headers);
      await setAutoPublish(db, { accountId: user.id, qid, on: body.on });
      return Response.json({ ok: true, autoPublish: body.on }, { headers });
    }
    if (body.action === 'answer') {
      const qid = text(body.qid, 20);
      const reportId = text(body.reportId, 20);
      const title = text(body.title, 200) ?? '';
      const answer = text(body.text, 20_000)?.replace(/\n{3,}/g, '\n\n') ?? '';
      if (!qid || !PROFILE_ID.test(qid) || !reportId || !PUBLIC_ID.test(reportId))
        return fail('Unknown profile or reading.', 400, headers);
      if (answer.length < 40)
        return fail('Write or say a little more: at least a few sentences.', 400, headers);
      const profile = await getProfile(db, qid);
      if (!profile) return fail('Unknown profile.', 404, headers);
      const id = await publishOwnAnswer(db, {
        accountId: user.id,
        qid,
        name: profile.label,
        reportId,
        title: title || `${profile.label} answers`,
        text: answer,
      });
      return Response.json({ ok: true, id, path: `/who/${qid}/as/${id}` }, { headers });
    }
    if (body.action === 'state') {
      const qid = text(body.qid, 20);
      const position = text(body.text, 600)?.replace(/\s+/g, ' ') ?? '';
      if (!qid || !PROFILE_ID.test(qid)) return fail('Unknown profile.', 400, headers);
      if (position.length < 8) return fail('Say a little more: a whole sentence.', 400, headers);
      const id = await statePosition(db, { accountId: user.id, qid, text: position });
      return Response.json({ ok: true, id }, { headers });
    }
    if (body.action === 'withdraw-position') {
      const positionId = text(body.positionId, 40);
      if (!positionId) return fail('Unknown position.', 400, headers);
      await withdrawPosition(db, { accountId: user.id, positionId });
      return Response.json({ ok: true }, { headers });
    }
    return fail('Unknown action.', 400, headers);
  } catch (error) {
    if (error instanceof NotOwner) return fail(error.message, 403, headers);
    if (error instanceof Error && error.message === 'Unknown reading.')
      return fail('Unknown reading.', 404, headers);
    throw error;
  }
}
