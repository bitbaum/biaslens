/**
 * The part of a rewrite or simulation that calls models and saves the text:
 * everything after the request was checked. The same function runs inside a
 * request (a reader's own key, which is never stored) or in the job worker
 * (everything else), so both paths save, label and count alike.
 */
import { ask } from '@bitbaum/ai-kit';
import { minutesUntilCapacity } from '@/lib/ai/capacity';

import { isPayingSubscriber } from '@/lib/ai/paying';
import { REMEMBER } from '@/lib/ai/app';
import { APP, voiceChain } from '@/lib/ai/voice-chain';
import type { ReportResult } from '@/lib/analysis/run';
import { labelFor, recordPosition } from '@/lib/claims/voice';
import { writingLanguage } from '@/lib/config/languages';
import type { RewriteForm, RewriteLength, Voice } from '@/lib/config/rewrite-modes';
import { attachSimulation } from '@/lib/entities/attach';
import { saveRewrite, type Db } from '@/lib/reports/store';
import { count } from '@/lib/usage/store';

import { checkedOthers } from './others';

import {
  acceptSupplied,
  RewriteFailure,
  SuppliedRefused,
  writeRewrite,
  type RewriteDeps,
  type RewriteInput,
} from './run';

/** Everything a rewrite needs once the request was checked. Plain data: it is stored on a job. */
export interface RewriteContext {
  reportId: string;
  form: RewriteForm;
  voice: Voice;
  length: RewriteLength;
  /** The article text the request established (re-read or the reader's matching copy). */
  text: string | null;
  personDescription: string | null;
  /** The person's public record, as `personCard` writes it. Absent on jobs queued before 1 Dec 2026. */
  personRecord?: string | null;
  /** What the person founded, runs, chairs, sits on the board of or owns (Wikidata), as `tiesLines` writes it. */
  personTies?: string[];
  /** An own profile's AI voice: written only from the positions its holder stated. */
  privateVoice?: boolean;
  /** The simulation this one answers, and what the writer is shown of it. Absent on older jobs. */
  inReplyToId?: string | null;
  answering?: RewriteInput['answering'];
  /** A draft its profile's holder approves before anyone else sees it. */
  held?: boolean;
  evidence: RewriteInput['evidence'];
  correction: RewriteInput['correction'];
  correctionByHolder: boolean;
  positions: NonNullable<RewriteInput['positions']>;
  /** The earlier text a correction changes or a restyle writes again. */
  revisesId: string | null;
  restyle?: RewriteInput['restyle'];
  /** What the reader said, kept as a position (stated for the holder, changed otherwise). */
  said: { quote: string; instead: string } | null;
  supplied: string | null;
  authorId: string | null;
  authorName: string | null;
  holderClaimId: string | null;
}

export type VoiceChoice = ReturnType<typeof voiceChain>;

export type RewriteOutcome = {
  id: string;
  form: RewriteForm;
  voice: Voice;
  profileQid: string | null;
  tier: VoiceChoice['tier'] | 'supplied';
  authorName: string | null;
  revisesId: string | null;
  /** The simulation this one answers, so a client can link the argument. */
  inReplyToId: string | null;
} & Awaited<ReturnType<typeof writeRewrite>>;

/** The chain a queued job runs on: never a reader's own key, which is not stored. */
export async function serverVoice(
  context: Pick<RewriteContext, 'voice' | 'authorId'>,
): Promise<VoiceChoice> {
  return voiceChain(process.env, {
    own: null,
    simulated: context.voice.kind === 'person' || context.voice.kind === 'outlet',
    paidReader: await isPayingSubscriber(context.authorId),
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? null,
  });
}

export async function executeRewrite(
  db: Db,
  result: ReportResult,
  context: RewriteContext,
  voice: VoiceChoice,
  signal: AbortSignal,
): Promise<RewriteOutcome> {
  const simulated = context.voice.kind === 'person' || context.voice.kind === 'outlet';
  if (voice.chain.length === 0)
    throw new RewriteFailure(
      'The rewrite studio is not configured on this server yet.',
      'NOT_CONFIGURED',
    );
  const rewriteInput: RewriteInput = {
    result,
    text: context.text,
    form: context.form,
    voice: context.voice,
    length: context.length,
    personDescription: context.personDescription,
    personRecord: context.personRecord ?? null,
    personTies: context.personTies ?? [],
    privateVoice: context.privateVoice ?? false,
    evidence: context.evidence,
    correction: context.correction,
    correctionByHolder: context.correctionByHolder,
    positions: context.positions,
    restyle: context.restyle ?? null,
    answering: context.answering ?? null,
  };
  const deps: RewriteDeps = {
    complete: async (messages, pass) => {
      const response = await ask({
        app: APP,
        feature: simulated ? 'simulation' : 'rewrite',
        // Queued or not, the person who asked for the text is following it.
        priority: 'waiting',
        remember: REMEMBER,
        chain: voice.chain,
        env: voice.env,
        extraHeaders: voice.extraHeaders,
        messages,
        signal,
        timeoutMs: voice.tier === 'free' ? 45_000 : 90_000,
        // Up to ten notes and six others, with reasons, in German too, need more than
        // 1,000 tokens; at 1,000 the JSON was cut off and the notes were lost.
        maxTokens:
          pass === 'write'
            ? context.length === 'full'
              ? 2_400
              : 900
            : pass === 'basis'
              ? 2_400
              : 1_000,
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
  const rewrite = context.supplied
    ? await acceptSupplied(rewriteInput, context.supplied, deps)
    : await writeRewrite(rewriteInput, deps);
  // Who else could answer: only checked public figures, described by Wikidata.
  if (rewrite.voiceNotes?.others.length) {
    rewrite.voiceNotes.others = await checkedOthers(rewrite.voiceNotes.others, result.language);
  }
  // An own profile's AI voice says which of its holder's positions it was given.
  if (context.privateVoice) {
    rewrite.voiceNotes = {
      ...(rewrite.voiceNotes ?? { notes: [], others: [] }),
      from: context.positions
        .filter((position) => position.origin === 'stated')
        .map((position) => position.text),
    };
  }
  // Changed by the holder: their claim goes with it, and the label says so.
  const claimId = context.correction && context.holderClaimId ? context.holderClaimId : null;
  if (claimId) {
    rewrite.label = labelFor(
      {
        voice: context.voice,
        promptVersion: rewrite.promptVersion,
        approvedAt: null,
        claimId,
        revisesId: context.revisesId,
      },
      writingLanguage(result.language, result.origin.url),
    );
  }
  const id = await saveRewrite(
    db,
    {
      reportId: context.reportId,
      form: context.form,
      voice: context.voice,
      length: context.length,
      revisesId: context.revisesId,
      inReplyToId: context.inReplyToId ?? null,
      held: context.held ?? false,
      authorId: context.authorId,
      claimId,
    },
    rewrite,
  );
  // What was said to change is kept: as the person's position when the holder
  // said it, as a reader's change otherwise (which never reaches a prompt).
  if (context.said && context.voice.kind === 'person' && context.voice.qid) {
    await recordPosition(db, {
      qid: context.voice.qid,
      accountId: context.authorId,
      text: context.said.instead,
      passage: context.said.quote || null,
      rewriteId: context.revisesId,
    }).catch(() => undefined);
  }
  await count(
    db,
    context.correction
      ? 'correction'
      : context.supplied
        ? 'simulation_supplied'
        : !simulated
          ? 'rewrite'
          : voice.tier === 'own'
            ? 'simulation_own_model'
            : 'simulation',
  );
  // A simulated person or outlet has a profile; the text goes on it under its label.
  let profileQid: string | null = null;
  if (context.voice.kind === 'person' || context.voice.kind === 'outlet') {
    profileQid = await attachSimulation(db, {
      voice: context.voice,
      personDescription: context.voice.kind === 'person' ? context.personDescription : null,
      reportId: context.reportId,
      rewriteId: id,
    }).catch(() => null);
  }
  return {
    id,
    ...rewrite,
    form: context.form,
    voice: context.voice,
    profileQid,
    tier: context.supplied ? 'supplied' : voice.tier,
    authorName: context.authorName,
    revisesId: context.revisesId,
    inReplyToId: context.inReplyToId ?? null,
  };
}

/** How a failure reads to the person who asked, whether the request waited or a job ran. */
export function rewriteError(
  error: unknown,
  tier: VoiceChoice['tier'],
): { status: number; message: string; extra?: Record<string, unknown> } {
  if (error instanceof SuppliedRefused)
    return {
      status: 422,
      message: error.message,
      extra: { reason: 'refused', code: 'REFUSED', problems: error.problems },
    };
  if (error instanceof RewriteFailure)
    return { status: 502, message: error.message, extra: { code: error.code } };
  if (tier === 'own') {
    // Their key, their vendor: say so, and never fall back to spend ours in their name.
    return {
      status: 502,
      message:
        'Your own model did not answer. Check the key and model in Settings, or remove them to use the free models.',
      extra: { reason: 'own_model_failed', code: 'OWN_MODEL_FAILED' },
    };
  }
  const minutes = minutesUntilCapacity(error);
  if (minutes !== null)
    return {
      status: 503,
      message: `Today’s free AI capacity is used up for the moment. It comes back in about ${minutes} minute${minutes === 1 ? '' : 's'}.`,
      extra: { reason: 'capacity', code: 'CAPACITY', minutes },
    };
  console.error('BiasLens rewrite failed', error instanceof Error ? error.name : '');
  return {
    status: 503,
    message: 'The rewrite could not be written. Please try again.',
    extra: { code: 'MODEL_UNAVAILABLE' },
  };
}

/**
 * Whether an own profile's AI voice has something to argue from: at least one
 * position its holder stated. Without one it would have to guess what a
 * person who is not a public figure thinks, so the request is refused.
 */
export function privateVoiceReady(positions: RewriteContext['positions']): boolean {
  return positions.some((position) => position.origin === 'stated');
}
