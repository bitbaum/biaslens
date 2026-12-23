import { after } from 'next/server';

import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { isPayingSubscriber } from '@/lib/ai/paying';
import { parseOwnModel, voiceChain } from '@/lib/ai/voice-chain';
import { getSession } from '@/lib/auth';
import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { parseRewriteRequest, RESTYLE_INSTRUCTIONS } from '@/lib/config/rewrite-modes';
import { SIMULATION_OPT_OUTS } from '@/lib/config/style-presets';
import { writingLanguage } from '@/lib/config/languages';
import { rewriteCopy } from '@/lib/config/rewrite-copy';
import { db } from '@/lib/db/client';
import { isVerifiedOwner, verifiedClaim } from '@/lib/claims/store';
import { promptPositions } from '@/lib/claims/voice';
import { checkAllowance, requesterKey } from '@/lib/jobs/allowance';
import { enqueueJob } from '@/lib/jobs/store';
import { ensureWorker } from '@/lib/jobs/worker';
import {
  checkPublicFigure,
  yearOfDeath,
  getEntities,
  normalizeName,
  PUBLIC_VOICE_OCCUPATIONS,
} from '@/lib/entities/wikidata';
import { citableFindings } from '@/lib/domain/investigation';
import { getInvestigation } from '@/lib/investigations/store';
import { getReport, getRewrite } from '@/lib/reports/store';
import {
  executeRewrite,
  privateVoiceReady,
  rewriteError,
  type RewriteContext,
} from '@/lib/rewrite/execute';
import { personCard } from '@/lib/rewrite/person-card';
import { exportPrompt, voiceName } from '@/lib/rewrite/run';
import { articleText } from '@/lib/reports/article-text';
import { getProfile, LOCAL_ID } from '@/lib/entities/store';
import { resolveProfile } from '@/lib/entities/profile';
import { personTies, tiesLines } from '@/lib/entities/wikidata';
import { count } from '@/lib/usage/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// A reader's own key is used inside the request (it is never stored); everything else is queued.
export const maxDuration = 120;

// A burst guard per account (or per address when not signed in), on top of the
// daily allowance counted from the Job table (`lib/jobs/allowance.ts`).
const limiter = slidingWindow({ limit: 12, windowMs: 60 * 60_000 });

// `code` is what the page words in the reader's language; `message` is the English fallback.
const fail = (
  code: string,
  message: string,
  status: number,
  headers?: HeadersInit,
  extra?: object,
) => Response.json({ ok: false, error: { code, message, ...extra } }, { status, headers });

export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('ORIGIN_DENIED', 'Request origin is not allowed.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return fail('BAD_MEDIA_TYPE', 'Send application/json.', 415);
  }
  // Who is asking: a simulation is written in someone's voice by somebody, and says so.
  const author = (await getSession().catch(() => null))?.user ?? null;
  const address = clientIp(request.headers);
  const limit = limiter.check('rewrite:' + (author ? 'account:' + author.id : address));
  const headers = toHeaders(limit);
  if (!limit.allowed)
    return fail(
      'RATE_LIMITED',
      'Rewrite limit reached for this hour. Try again later.',
      429,
      headers,
    );
  if (!process.env.DATABASE_URL)
    return fail(
      'NOT_CONFIGURED',
      'The rewrite studio is not available on this server yet.',
      503,
      headers,
    );

  let body: unknown;
  try {
    body = await readBoundedJson(request, 120_000);
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('BODY_TOO_LARGE', 'Request body is too large.', 413, headers)
      : fail('INVALID_JSON', 'Request body must be JSON.', 400, headers);
  }
  const parsed = parseRewriteRequest(body);
  if (!parsed.ok) return fail('INVALID_INPUT', parsed.error, 400, headers);
  const input = parsed.data;

  const saved = await getReport(db, input.reportId);
  if (!saved) return fail('UNKNOWN_READING', 'Unknown reading.', 404, headers);

  // Written again in another tone or length: the same voice and form as the
  // earlier text on the same reading, whatever the request said.
  let restyle: { draft: string; instruction: string } | null = null;
  // Answering another simulation on the same reading: the argument goes on.
  let answering: RewriteContext['answering'] = null;
  if (input.inReplyTo) {
    const earlier = await getRewrite(db, input.inReplyTo);
    const earlierName = earlier ? voiceName(earlier.voice) : null;
    // Only an AI text is answered here; a person's own answer is theirs, not material for a voice.
    if (
      !earlier ||
      earlier.reportId !== saved.id ||
      earlier.withdrawnAt ||
      !earlier.simulated ||
      !earlierName
    )
      return fail('NOT_ON_READING', 'That text is not on this reading.', 422, headers);
    const sameVoice =
      earlier.voice.kind === input.voice.kind &&
      voiceName(earlier.voice) ===
        (input.voice.kind === 'person' ? input.voice.name : voiceName(input.voice));
    if (sameVoice)
      return fail(
        'SAME_VOICE',
        'A voice does not answer itself here. Pick another voice.',
        422,
        headers,
      );
    answering = { name: earlierName, title: earlier.title, text: earlier.text };
  }
  if (input.restyle) {
    const earlier = await getRewrite(db, input.restyle.rewriteId);
    if (!earlier || earlier.reportId !== saved.id)
      return fail('NOT_ON_READING', 'That text is not on this reading.', 422, headers);
    // The year of death is set again below from Wikidata, as for any request.
    input.voice = earlier.voice;
    input.form = earlier.form;
    input.length =
      input.restyle.how === 'shorter'
        ? 'short'
        : input.restyle.how === 'longer'
          ? 'full'
          : earlier.length;
    restyle = { draft: earlier.text, instruction: RESTYLE_INSTRUCTIONS[input.restyle.how] };
  }
  const result = saved.result;

  // The article text: the reader's copy if it is the examined text, else re-read
  // from its link and accepted only if it is still the same text.
  const text = await articleText(result, input.text ?? null);
  if (input.form === 'rewrite' && !text) {
    return fail(
      'ARTICLE_TEXT_NEEDED',
      'The original text is needed to rewrite it, and it has changed or cannot be read. Examine the article again, then rewrite it.',
      422,
      headers,
    );
  }

  // A refusal says why in a sentence, in the reading's language; the code stays as `reason`.
  const personError = (reason: keyof ReturnType<typeof rewriteCopy>['personErrors']) =>
    rewriteCopy(writingLanguage(result.language, result.origin.url)).personErrors[reason];
  // A person is simulated only if Wikidata shows a public figure with a public voice.
  let personDescription: string | null = null;
  // An own profile's AI voice is held for its holder's approval unless they turned that off.
  let held = false;
  // An own profile is not a public figure: its AI voice knows only what its holder stated.
  let privateVoice = false;
  if (input.voice.kind === 'person') {
    const voice = input.voice;
    const optedOut = SIMULATION_OPT_OUTS.some(
      (entry) =>
        (voice.qid && entry.qid === voice.qid) ||
        normalizeName(entry.name) === normalizeName(voice.name),
    );
    if (optedOut)
      return fail('PERSON', personError('opted_out'), 422, headers, { reason: 'opted_out' });
    if (voice.qid && LOCAL_ID.test(voice.qid)) {
      // A profile not on Wikidata: only an own profile has an AI voice, and
      // only its holder asks for it; the text is a draft until they approve.
      const own = await getProfile(db, voice.qid);
      if (!own || own.origin !== 'self')
        return fail(
          'PERSON',
          'A profile started by a reader has no AI voice until the person holds it.',
          422,
          headers,
          { reason: 'not_public_voice' },
        );
      if (!author || !(await isVerifiedOwner(db, own.qid, author.id)))
        return fail('PERSON', `Only ${own.label} can ask for their AI voice.`, 403, headers, {
          reason: 'not_holder',
        });
      voice.name = own.label;
      personDescription = own.description;
      held = !own.autoPublish;
      privateVoice = true;
    } else if (voice.qid) {
      const [entity] = await getEntities([voice.qid], result.language).catch(() => []);
      const ok =
        entity?.wikipedia &&
        normalizeName(entity.label) === normalizeName(voice.name) &&
        (entity.claims.P106 ?? []).some((occupation) => occupation in PUBLIC_VOICE_OCCUPATIONS);
      if (!ok)
        return fail('PERSON', personError('not_public_voice'), 422, headers, {
          reason: 'not_public_voice',
        });
      personDescription = entity.description;
      voice.died = yearOfDeath(entity);
    } else {
      const check = await checkPublicFigure(voice.name, result.language);
      if (!check.ok) {
        return fail('PERSON', personError(check.reason), 422, headers, {
          reason: check.reason,
          candidates: check.candidates ?? [],
        });
      }
      if (SIMULATION_OPT_OUTS.some((entry) => entry.qid === check.qid)) {
        return fail('PERSON', personError('opted_out'), 422, headers, { reason: 'opted_out' });
      }
      voice.qid = check.qid;
      voice.name = check.label;
      personDescription = check.description;
      voice.died = check.died;
    }
  } else if (input.voice.kind === 'outlet' && !input.voice.outlet) {
    const voice = input.voice;
    if (voice.qid && !LOCAL_ID.test(voice.qid)) {
      const [entity] = await getEntities([voice.qid], result.language).catch(() => []);
      if (entity) {
        voice.name = entity.label;
        voice.description = entity.description;
      }
    } else if (voice.name) {
      const resolved = await resolveProfile({
        name: voice.name,
        role: 'outlet',
        context: null,
        language: result.language,
      }).catch(() => ({ status: 'lookup_failed' as const }));
      if (resolved.status === 'ambiguous') {
        return fail(
          'PERSON',
          'Several media outlets match that name. Pick one below.',
          422,
          headers,
          {
            reason: 'ambiguous',
            candidates: resolved.candidates,
          },
        );
      }
      if (resolved.status === 'found') {
        voice.qid = resolved.profile.qid;
        voice.name = resolved.profile.label;
        voice.description = resolved.profile.description;
      }
    }
  }

  let evidence: { investigationId: string; findings: string[]; omissions: string[] } | null = null;
  if (input.investigationId) {
    const investigation = await getInvestigation(db, input.investigationId);
    if (!investigation)
      return fail('UNKNOWN_INVESTIGATION', 'Unknown investigation.', 404, headers);
    evidence = {
      investigationId: investigation.id,
      findings: citableFindings(investigation.investigation),
      omissions: investigation.investigation.omissions,
    };
  }

  // The profile's verified holder, when they are the one asking about their own voice.
  const holderClaim =
    input.voice.kind === 'person' && input.voice.qid && author
      ? await verifiedClaim(db, input.voice.qid).then((claim) =>
          claim?.accountId === author.id ? claim : null,
        )
      : null;
  if (input.correction && !input.correction.quote && !holderClaim)
    return fail(
      'INVALID_INPUT',
      'Say which passage to change and what they would hold instead.',
      400,
      headers,
    );

  // A correction changes one earlier simulation of the same person on the same reading.
  let correction: { draft: string; quote: string; instead: string } | null = null;
  if (input.correction) {
    const earlier = await getRewrite(db, input.correction.rewriteId);
    const same =
      earlier &&
      earlier.reportId === saved.id &&
      earlier.voice.kind === 'person' &&
      input.voice.kind === 'person' &&
      earlier.voice.qid === input.voice.qid &&
      earlier.text.replace(/\s+/g, ' ').includes(input.correction.quote.replace(/\s+/g, ' '));
    if (!same)
      return fail('NOT_ON_READING', 'That passage is not in the text to change.', 422, headers);
    correction = {
      draft: earlier.text,
      quote: input.correction.quote,
      instead: input.correction.instead,
    };
  }

  // A simulated voice takes the best model it may: the reader's own, then a
  // paid one the server names for a paying subscriber (within ai-kit's caps),
  // then the free chain. Anonymous and non-paying readers never reach paid.
  const own = parseOwnModel(input.ownModel);
  if (input.ownModel && !own)
    return fail('OWN_MODEL_INVALID', 'Your own model’s settings are not valid.', 400, headers);
  const simulated = input.voice.kind === 'person' || input.voice.kind === 'outlet';
  const paidReader = await isPayingSubscriber(author?.id ?? null);
  const voice = voiceChain(process.env, {
    own,
    simulated,
    paidReader,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  });
  if (voice.chain.length === 0)
    return fail(
      'NOT_CONFIGURED',
      'The rewrite studio is not configured on this server yet.',
      503,
      headers,
    );
  // Who the person is, from the public record: the stored profile, or read now
  // when there is none yet. A failure leaves the writer with the description only.
  let personRecord: string | null = null;
  let ties: string[] = [];
  if (input.voice.kind === 'person' && input.voice.qid && !LOCAL_ID.test(input.voice.qid)) {
    const qid = input.voice.qid;
    // What the person founded, runs or chairs: read from those organisations' statements, at most 6 s.
    const tiesRead = Promise.race([
      personTies(qid, 'en').then(tiesLines),
      new Promise<string[]>((resolve) => setTimeout(() => resolve([]), 6_000)),
    ]).catch(() => [] as string[]);
    const stored = await getProfile(db, qid).catch(() => null);
    const record =
      stored?.record ??
      (await resolveProfile({
        name: input.voice.name,
        role: 'voice',
        context: null,
        language: 'en',
        qid,
      })
        .then((found) => (found.status === 'found' ? found.profile : null))
        .catch(() => null));
    ties = await tiesRead;
    personRecord = personCard(record, ties);
  }
  // What the person or outlet holds, from the verified holder or a cited work: never a reader's change.
  const positionQid =
    (input.voice.kind === 'person' || input.voice.kind === 'outlet') && input.voice.qid
      ? input.voice.qid
      : null;
  const positions = positionQid ? await promptPositions(db, positionQid).catch(() => []) : [];
  // It never guesses what a person who is not a public figure thinks: it asks them first.
  if (privateVoice && !input.supplied && !privateVoiceReady(positions))
    return fail('PERSON', personError('no_positions'), 422, headers, {
      reason: 'no_positions',
    });
  const context: RewriteContext = {
    reportId: saved.id,
    form: input.form,
    voice: input.voice,
    length: input.length,
    text,
    personDescription,
    personRecord,
    personTies: ties,
    privateVoice,
    held,
    inReplyToId: answering ? input.inReplyTo : null,
    answering,
    evidence,
    correction,
    correctionByHolder: !!(correction && holderClaim),
    positions,
    revisesId: input.correction?.rewriteId ?? input.restyle?.rewriteId ?? null,
    restyle,
    said: input.correction
      ? { quote: input.correction.quote, instead: input.correction.instead }
      : null,
    supplied: input.supplied,
    authorId: author?.id ?? null,
    authorName: author?.name?.trim() || null,
    holderClaimId: holderClaim?.id ?? null,
  };
  // The prompt alone, for a reader who will run it in the AI app they already pay for.
  if (input.exportPrompt) {
    after(() => count(db, 'prompt_copied'));
    return Response.json(
      { ok: true, prompt: exportPrompt({ ...context, result, correction }) },
      { headers },
    );
  }

  // A reader's own key is used now and never stored, so that work stays in the
  // request; it costs BiasLens nothing, so it does not count against an allowance.
  if (voice.tier === 'own') {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(110_000)]);
    try {
      const rewrite = await executeRewrite(db, result, context, voice, signal);
      return Response.json({ ok: true, rewrite }, { headers });
    } catch (error) {
      const failure = rewriteError(error, voice.tier);
      return fail(
        String(failure.extra?.code ?? 'REWRITE_FAILED'),
        failure.message,
        failure.status,
        headers,
        failure.extra,
      );
    }
  }

  // The day's allowance, per account or address, counted from the Job table.
  const requester = requesterKey({ accountId: author?.id ?? null, address });
  const allowance = await checkAllowance(db, requester);
  if (!allowance.allowed) {
    const hours = Math.ceil(allowance.retryAfterSeconds / 3600);
    return fail(
      'ALLOWANCE',
      allowance.signedIn
        ? `You have used today’s allowance of simulations and rewrites. It opens again in about ${hours} hour${hours === 1 ? '' : 's'}.`
        : `This address has used today’s allowance. Sign in for your own allowance, or try again in about ${hours} hour${hours === 1 ? '' : 's'}.`,
      429,
      {
        ...Object.fromEntries(new Headers(headers)),
        'retry-after': String(allowance.retryAfterSeconds),
      },
      { reason: 'allowance', signedIn: allowance.signedIn, hours },
    );
  }

  // Everything else is queued: the page follows `GET /api/jobs/<id>`.
  const job = await enqueueJob(db, { kind: 'rewrite', requester, input: { context } });
  ensureWorker(db);
  return Response.json({ ok: true, job: { id: job, state: 'queued' } }, { status: 202, headers });
}
