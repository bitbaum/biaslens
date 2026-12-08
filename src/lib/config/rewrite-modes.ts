/**
 * What the rewrite studio can write. Two forms (the same story told
 * differently, or a response to it) and the voices each form allows.
 * Simulated voices (an outlet, a named person) always carry a label that the
 * code, not the model, writes.
 */
import { isOutputLanguage } from './languages';
import { perspective, type PerspectiveId } from './perspectives';
import { stylePreset, type StylePresetId } from './style-presets';

export const REWRITE_FORMS = ['rewrite', 'response'] as const;
export type RewriteForm = (typeof REWRITE_FORMS)[number];

export const REWRITE_LENGTHS = ['short', 'full'] as const;
export type RewriteLength = (typeof REWRITE_LENGTHS)[number];

export type Voice =
  | { kind: 'neutral' }
  | { kind: 'perspective'; axes: PerspectiveId[]; custom?: string | null }
  | {
      kind: 'outlet';
      outlet?: StylePresetId | null;
      /** Any media outlet beyond the quick presets: name, optional Wikidata/local id and short description. */
      name?: string;
      qid?: string | null;
      description?: string | null;
    }
  | {
      kind: 'person';
      name: string;
      qid: string | null;
      /** Year of death, set by the server from Wikidata; never taken from a request. */
      died?: string | null;
    }
  | { kind: 'biaslens' }
  | { kind: 'letter' }
  | { kind: 'me' };

export type VoiceKind = Voice['kind'];

/** Which voices each form offers, in the order the studio shows them. */
export const VOICES_FOR: Record<RewriteForm, VoiceKind[]> = {
  rewrite: ['neutral', 'perspective', 'outlet', 'person'],
  response: ['biaslens', 'letter', 'me', 'perspective', 'outlet', 'person'],
};

export const SIMULATED: ReadonlySet<VoiceKind> = new Set(['outlet', 'person']);

export const WORDS: Record<RewriteLength, string> = {
  short: 'about 150 words',
  full: '450 to 600 words',
};

/**
 * One-tap ways to write a text again: tone and length, never positions.
 * The instruction to the model is written here, not by the reader.
 */
export const RESTYLES = ['sharper', 'calmer', 'shorter', 'longer', 'another'] as const;
export type Restyle = (typeof RESTYLES)[number];

export const RESTYLE_INSTRUCTIONS: Record<Restyle, string> = {
  sharper:
    'Write it again sharper: shorter sentences, the strongest point first, more direct about what is wrong. Never insulting, never personal.',
  calmer:
    'Write it again calmer: measured, generous to the other side where the article allows it, without giving up any position.',
  shorter: 'Write it again shorter: keep only the strongest points, about half the length.',
  longer:
    'Write it again longer: develop each point with what the article itself says, about half again as long. Add no facts the article does not contain.',
  another:
    'Write another take: a different opening, a different order and different wording, the same positions.',
};

export type ParsedRewriteRequest = {
  reportId: string;
  form: RewriteForm;
  voice: Voice;
  length: RewriteLength;
  text: string | null;
  language: string | null;
  /** A saved investigation whose linked findings the rewrite may cite. */
  investigationId: string | null;
  /**
   * A reader's correction of an earlier simulation: which rewrite, the passage
   * they say is not the person's view, and what the person would hold instead.
   */
  correction: { rewriteId: string; quote: string; instead: string } | null;
  /** The reader's own vendor key and model, unvalidated here (see `parseOwnModel`). */
  ownModel: unknown;
  /** Only build the prompt, for a reader to take to their own AI app. */
  exportPrompt: boolean;
  /** A text written elsewhere (another AI app, or by hand) to format, check and publish. */
  supplied: string | null;
  /** Write an earlier text again in another tone or length: which text, and how. */
  restyle: { rewriteId: string; how: Restyle } | null;
  /** Answer another simulation on the same reading instead of the article alone: the argument goes on. */
  inReplyTo: string | null;
};

/** Validate a studio request at the boundary. */
export function parseRewriteRequest(
  value: unknown,
): { ok: true; data: ParsedRewriteRequest } | { ok: false; error: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, error: 'Send a JSON object.' };
  }
  const raw = value as Record<string, unknown>;
  if (typeof raw.reportId !== 'string' || !/^[a-zA-Z0-9]{8,16}$/.test(raw.reportId)) {
    return { ok: false, error: 'Unknown reading.' };
  }
  if (!REWRITE_FORMS.includes(raw.form as RewriteForm))
    return { ok: false, error: 'Choose what to write.' };
  if (!REWRITE_LENGTHS.includes(raw.length as RewriteLength))
    return { ok: false, error: 'Choose a length.' };
  const form = raw.form as RewriteForm;
  const v = raw.voice as Record<string, unknown> | null;
  if (!v || typeof v !== 'object' || typeof v.kind !== 'string')
    return { ok: false, error: 'Choose a voice.' };
  if (!VOICES_FOR[form].includes(v.kind as VoiceKind)) {
    return { ok: false, error: 'That voice is not available for this form.' };
  }
  let voice: Voice;
  switch (v.kind) {
    case 'perspective': {
      const axes = Array.isArray(v.axes) ? [...new Set(v.axes)] : [];
      const custom =
        typeof v.custom === 'string'
          ? v.custom
              .replace(/[\x00-\x1f\x7f]/g, ' ')
              .replace(/\s+/g, ' ')
              .trim()
          : '';
      if (custom.length > 240) {
        return { ok: false, error: 'Keep your custom premise under 240 characters.' };
      }
      if (custom.length > 0 && custom.length < 8) {
        return { ok: false, error: 'State your custom premise in at least a short phrase.' };
      }
      if (
        axes.length > 2 ||
        !axes.every((axis) => typeof axis === 'string' && perspective(axis)) ||
        (axes.length === 0 && custom.length === 0)
      ) {
        return { ok: false, error: 'Choose one or two value premises, or write your own.' };
      }
      voice = {
        kind: 'perspective',
        axes: axes as PerspectiveId[],
        ...(custom ? { custom } : {}),
      };
      break;
    }
    case 'outlet': {
      if (typeof v.outlet === 'string' && stylePreset(v.outlet)) {
        voice = { kind: 'outlet', outlet: v.outlet as StylePresetId };
        break;
      }
      const name = typeof v.name === 'string' ? v.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 2 || name.length > 120)
        return { ok: false, error: 'Enter the media outlet’s name or choose one above.' };
      const qid =
        typeof v.qid === 'string' && /^(?:Q\d+|L[a-z][a-z0-9]{11})$/.test(v.qid) ? v.qid : null;
      const description =
        typeof v.description === 'string' ? v.description.trim().slice(0, 240) || null : null;
      voice = { kind: 'outlet', outlet: null, name, qid, description };
      break;
    }
    case 'person': {
      const name = typeof v.name === 'string' ? v.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 3 || name.length > 80)
        return { ok: false, error: 'Enter the person’s full name.' };
      // A Wikidata item, or the local id of a profile an account made for itself.
      const qid =
        typeof v.qid === 'string' && /^(?:Q\d+|L[a-z][a-z0-9]{11})$/.test(v.qid) ? v.qid : null;
      voice = { kind: 'person', name, qid };
      break;
    }
    default:
      voice = { kind: v.kind } as Voice;
  }
  let text: string | null = null;
  if (raw.text !== undefined && raw.text !== null) {
    if (typeof raw.text !== 'string' || raw.text.length > 30_000)
      return { ok: false, error: 'The article text is too long.' };
    text = raw.text;
  }
  let correction: ParsedRewriteRequest['correction'] = null;
  if (raw.correction !== undefined && raw.correction !== null) {
    const c = raw.correction as Record<string, unknown>;
    const quote = typeof c?.quote === 'string' ? c.quote.trim() : '';
    const instead = typeof c?.instead === 'string' ? c.instead.trim().replace(/\s+/g, ' ') : '';
    if (
      voice.kind !== 'person' ||
      typeof c?.rewriteId !== 'string' ||
      !/^[a-zA-Z0-9]{8,16}$/.test(c.rewriteId) ||
      // An empty passage means "the whole text": only the profile's holder may
      // ask for that, which the route checks.
      (quote.length > 0 && quote.length < 12) ||
      quote.length > 400 ||
      instead.length < 3 ||
      instead.length > 600
    ) {
      return { ok: false, error: 'Say which passage to change and what they would hold instead.' };
    }
    correction = { rewriteId: c.rewriteId, quote, instead };
  }
  let supplied: string | null = null;
  if (raw.supplied !== undefined && raw.supplied !== null) {
    if (voice.kind !== 'person' || form !== 'response')
      return { ok: false, error: 'A pasted text is published as a person’s answer.' };
    if (typeof raw.supplied !== 'string' || raw.supplied.length > 14_000)
      return { ok: false, error: 'The pasted text is too long.' };
    supplied = raw.supplied;
  }
  let restyle: ParsedRewriteRequest['restyle'] = null;
  if (raw.restyle !== undefined && raw.restyle !== null) {
    const r = raw.restyle as Record<string, unknown>;
    if (
      typeof r?.rewriteId !== 'string' ||
      !/^[a-zA-Z0-9]{8,16}$/.test(r.rewriteId) ||
      !RESTYLES.includes(r.how as Restyle) ||
      correction ||
      supplied !== null
    )
      return { ok: false, error: 'Say which text to write again, and how.' };
    restyle = { rewriteId: r.rewriteId, how: r.how as Restyle };
  }
  let inReplyTo: string | null = null;
  if (raw.inReplyTo !== undefined && raw.inReplyTo !== null) {
    if (
      typeof raw.inReplyTo !== 'string' ||
      !/^[a-zA-Z0-9]{8,16}$/.test(raw.inReplyTo) ||
      form !== 'response' ||
      (voice.kind !== 'person' && voice.kind !== 'outlet') ||
      correction ||
      restyle ||
      supplied !== null
    )
      return { ok: false, error: 'Only a person or an outlet answers another text.' };
    inReplyTo = raw.inReplyTo;
  }
  return {
    ok: true,
    data: {
      exportPrompt: raw.exportPrompt === true,
      supplied,
      restyle,
      inReplyTo,
      correction,
      ownModel: raw.ownModel ?? null,
      reportId: raw.reportId,
      form,
      voice,
      length: raw.length as RewriteLength,
      text,
      language: isOutputLanguage(raw.language) ? raw.language : null,
      investigationId:
        typeof raw.investigationId === 'string' && /^[a-zA-Z0-9]{8,16}$/.test(raw.investigationId)
          ? raw.investigationId
          : null,
    },
  };
}
