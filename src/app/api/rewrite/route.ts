import { createHash } from 'node:crypto';

import { after } from 'next/server';

import { complete } from '@bitbaum/ai-kit';
import { clientIp, slidingWindow, toHeaders } from '@bitbaum/limitkit';

import { APP, parseOwnModel, voiceChain } from '@/lib/ai/voice-chain';
import { getSession } from '@/lib/auth';
import { MAX_MODEL_CHARS } from '@/lib/analysis/run';
import { cleanSourceText } from '@/lib/analysis/quote-locate';
import { readSource } from '@/lib/analysis/source';
import { BodyTooLarge, originAllowed, readBoundedJson } from '@/lib/api/guard';
import { parseRewriteRequest } from '@/lib/config/rewrite-modes';
import { SIMULATION_OPT_OUTS } from '@/lib/config/style-presets';
import { db } from '@/lib/db/client';
import { verifiedClaim } from '@/lib/claims/store';
import { labelFor, promptPositions, recordPosition } from '@/lib/claims/voice';
import { writingLanguage } from '@/lib/config/languages';
import { attachSimulation } from '@/lib/entities/attach';
import {
  checkPublicFigure,
  yearOfDeath,
  getEntities,
  normalizeName,
  PUBLIC_VOICE_OCCUPATIONS,
} from '@/lib/entities/wikidata';
import { citableFindings } from '@/lib/domain/investigation';
import { getInvestigation } from '@/lib/investigations/store';
import { getReport, getRewrite, saveRewrite } from '@/lib/reports/store';
import {
  acceptSupplied,
  exportPrompt,
  RewriteFailure,
  SuppliedRefused,
  writeRewrite,
  type RewriteDeps,
} from '@/lib/rewrite/run';
import { count } from '@/lib/usage/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const limiter = slidingWindow({ limit: 6, windowMs: 60 * 60_000 });

const fail = (message: string, status: number, headers?: HeadersInit, extra?: object) =>
  Response.json({ ok: false, error: { message, ...extra } }, { status, headers });

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex');

export async function POST(request: Request) {
  if (!originAllowed(request)) return fail('Request origin is not allowed.', 403);
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    return fail('Send application/json.', 415);
  }
  const limit = limiter.check('rewrite:' + clientIp(request.headers));
  const headers = toHeaders(limit);
  if (!limit.allowed)
    return fail('Rewrite limit reached for this hour. Try again later.', 429, headers);
  if (!process.env.DATABASE_URL)
    return fail('The rewrite studio is not available on this server yet.', 503, headers);

  let body: unknown;
  try {
    body = await readBoundedJson(request, 120_000);
  } catch (error) {
    return error instanceof BodyTooLarge
      ? fail('Request body is too large.', 413, headers)
      : fail('Request body must be JSON.', 400, headers);
  }
  const parsed = parseRewriteRequest(body);
  if (!parsed.ok) return fail(parsed.error, 400, headers);
  const input = parsed.data;

  const saved = await getReport(db, input.reportId);
  if (!saved) return fail('Unknown reading.', 404, headers);
  const result = saved.result;

  // The article text: the reader's copy if it is the examined text, else re-read
  // from its link and accepted only if it is still the same text.
  let text: string | null = null;
  if (input.text) {
    const candidate = cleanSourceText(input.text).slice(0, MAX_MODEL_CHARS);
    if (sha(candidate) === result.origin.textSha256) text = candidate;
  }
  if (!text && result.origin.url && result.origin.kind !== 'user-pasted-text') {
    const fetched = await readSource(result.origin.url, MAX_MODEL_CHARS + 2_000);
    if (fetched.ok) {
      const candidate = fetched.text.slice(0, MAX_MODEL_CHARS);
      if (sha(candidate) === result.origin.textSha256) text = candidate;
    }
  }
  if (input.form === 'rewrite' && !text) {
    return fail(
      'The original text is needed to rewrite it, and it has changed or cannot be read. Examine the article again, then rewrite it.',
      422,
      headers,
    );
  }

  // A person is simulated only if Wikidata shows a public figure with a public voice.
  let personDescription: string | null = null;
  if (input.voice.kind === 'person') {
    const voice = input.voice;
    const optedOut = SIMULATION_OPT_OUTS.some(
      (entry) =>
        (voice.qid && entry.qid === voice.qid) ||
        normalizeName(entry.name) === normalizeName(voice.name),
    );
    if (optedOut) return fail('opted_out', 422, headers, { reason: 'opted_out' });
    if (voice.qid) {
      const [entity] = await getEntities([voice.qid], result.language).catch(() => []);
      const ok =
        entity?.wikipedia &&
        normalizeName(entity.label) === normalizeName(voice.name) &&
        (entity.claims.P106 ?? []).some((occupation) => occupation in PUBLIC_VOICE_OCCUPATIONS);
      if (!ok) return fail('not_public_voice', 422, headers, { reason: 'not_public_voice' });
      personDescription = entity.description;
      voice.died = yearOfDeath(entity);
    } else {
      const check = await checkPublicFigure(voice.name, result.language);
      if (!check.ok) {
        return fail(check.reason, 422, headers, {
          reason: check.reason,
          candidates: check.candidates ?? [],
        });
      }
      if (SIMULATION_OPT_OUTS.some((entry) => entry.qid === check.qid)) {
        return fail('opted_out', 422, headers, { reason: 'opted_out' });
      }
      voice.qid = check.qid;
      voice.name = check.label;
      personDescription = check.description;
      voice.died = check.died;
    }
  }

  let evidence: { investigationId: string; findings: string[]; omissions: string[] } | null = null;
  if (input.investigationId) {
    const investigation = await getInvestigation(db, input.investigationId);
    if (!investigation) return fail('Unknown investigation.', 404, headers);
    evidence = {
      investigationId: investigation.id,
      findings: citableFindings(investigation.investigation),
      omissions: investigation.investigation.omissions,
    };
  }

  // Who is asking: a simulation is written in someone's voice by somebody, and says so.
  const author = (await getSession().catch(() => null))?.user ?? null;
  // The profile's verified holder, when they are the one asking about their own voice.
  const holderClaim =
    input.voice.kind === 'person' && input.voice.qid && author
      ? await verifiedClaim(db, input.voice.qid).then((claim) =>
          claim?.accountId === author.id ? claim : null,
        )
      : null;
  if (input.correction && !input.correction.quote && !holderClaim)
    return fail('Say which passage to change and what they would hold instead.', 400, headers);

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
    if (!same) return fail('That passage is not in the text to change.', 422, headers);
    correction = {
      draft: earlier.text,
      quote: input.correction.quote,
      instead: input.correction.instead,
    };
  }

  // A simulated voice takes the best model it may: the reader's own, then a
  // paid one the server names (within ai-kit's caps), then the free chain.
  const own = parseOwnModel(input.ownModel);
  if (input.ownModel && !own) return fail('Your own model’s settings are not valid.', 400, headers);
  const simulated = input.voice.kind === 'person' || input.voice.kind === 'outlet';
  const voice = voiceChain(process.env, {
    own,
    simulated,
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  });
  const chain = voice.chain;
  if (chain.length === 0)
    return fail('The rewrite studio is not configured on this server yet.', 503, headers);
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(110_000)]);
  try {
    // What the person holds, from the person or a cited work: never a reader's change.
    const positions =
      input.voice.kind === 'person' && input.voice.qid
        ? await promptPositions(db, input.voice.qid).catch(() => [])
        : [];
    const rewriteInput = {
      result,
      text,
      form: input.form,
      voice: input.voice,
      length: input.length,
      personDescription,
      evidence,
      correction,
      correctionByHolder: !!(correction && holderClaim),
      positions,
    };
    // The prompt alone, for a reader who will run it in the AI app they already pay for.
    if (input.exportPrompt) {
      after(() => count(db, 'prompt_copied'));
      return Response.json({ ok: true, prompt: exportPrompt(rewriteInput) }, { headers });
    }
    const deps: RewriteDeps = {
      complete: async (messages, pass) => {
        const response = await complete({
          chain,
          env: voice.env,
          extraHeaders: voice.extraHeaders,
          app: APP,
          feature: simulated ? 'simulation' : 'rewrite',
          messages,
          signal,
          timeoutMs: voice.tier === 'free' ? 45_000 : 90_000,
          maxTokens: pass === 'write' ? (input.length === 'full' ? 2_400 : 900) : 1_000,
          temperature: pass === 'write' ? 0.6 : 0.1,
          reasoning: 'light',
          // Not every vendor's OpenAI surface takes response_format; the prompt
          // asks for JSON and the parser is tolerant, so only the free chain sends it.
          ...(voice.tier === 'free'
            ? { extraBody: { response_format: { type: 'json_object' } } }
            : {}),
        });
        return { text: response.text, modelId: response.id };
      },
    };
    const rewrite = input.supplied
      ? await acceptSupplied(rewriteInput, input.supplied, deps)
      : await writeRewrite(rewriteInput, deps);
    // Changed by the holder: their claim goes with it, and the label says so.
    const claimId = correction && holderClaim ? holderClaim.id : null;
    if (claimId) {
      rewrite.label = labelFor(
        {
          voice: input.voice,
          promptVersion: rewrite.promptVersion,
          approvedAt: null,
          claimId,
          revisesId: input.correction?.rewriteId ?? null,
        },
        writingLanguage(result.language, result.origin.url),
      );
    }
    const id = await saveRewrite(
      db,
      {
        reportId: saved.id,
        form: input.form,
        voice: input.voice,
        length: input.length,
        revisesId: input.correction?.rewriteId ?? null,
        authorId: author?.id ?? null,
        claimId,
      },
      rewrite,
    );
    // What was said to change is kept: as the person's position when the holder
    // said it, as a reader's change otherwise (which never reaches a prompt).
    if (input.correction && input.voice.kind === 'person' && input.voice.qid) {
      const qid = input.voice.qid;
      const said = input.correction;
      after(() =>
        recordPosition(db, {
          qid,
          accountId: author?.id ?? null,
          text: said.instead,
          passage: said.quote || null,
          rewriteId: said.rewriteId,
        }).catch(() => undefined),
      );
    }
    const simulatedVoice = input.voice.kind === 'person' || input.voice.kind === 'outlet';
    after(() =>
      count(
        db,
        input.correction
          ? 'correction'
          : input.supplied
            ? 'simulation_supplied'
            : !simulatedVoice
              ? 'rewrite'
              : voice.tier === 'own'
                ? 'simulation_own_model'
                : 'simulation',
      ),
    );
    // A simulated person or outlet has a profile; the text goes on it under its label.
    let profileQid: string | null = null;
    if (input.voice.kind === 'person') {
      profileQid = await attachSimulation(db, {
        voice: input.voice,
        personDescription,
        reportId: saved.id,
        rewriteId: id,
      }).catch(() => null);
    } else if (input.voice.kind === 'outlet') {
      const voice = input.voice;
      after(() =>
        attachSimulation(db, {
          voice,
          personDescription: null,
          reportId: saved.id,
          rewriteId: id,
        }).catch(() => null),
      );
    }
    return Response.json(
      {
        ok: true,
        rewrite: {
          id,
          ...rewrite,
          form: input.form,
          voice: input.voice,
          profileQid,
          tier: input.supplied ? ('supplied' as const) : voice.tier,
          authorName: author?.name?.trim() || null,
          revisesId: input.correction?.rewriteId ?? null,
        },
      },
      { headers },
    );
  } catch (error) {
    if (error instanceof SuppliedRefused) {
      return fail(error.message, 422, headers, { reason: 'refused', problems: error.problems });
    }
    if (error instanceof RewriteFailure) return fail(error.message, 502, headers);
    if (voice.tier === 'own') {
      // Their key, their vendor: say so, and never fall back to spend ours in their name.
      return fail(
        'Your own model did not answer. Check the key and model in Settings, or remove them to use the free models.',
        502,
        headers,
        { reason: 'own_model_failed' },
      );
    }
    console.error('BiasLens rewrite failed', error instanceof Error ? error.name : '');
    return fail('The rewrite could not be written. Please try again.', 503, headers);
  }
}
