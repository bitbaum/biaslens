/** Words of the rewrite studio and the labels every rewrite carries. */
import type { OutputLanguage } from './languages';
import type { RewriteForm, RewriteLength, VoiceKind } from './rewrite-modes';
import { cached, copyFrom } from './copy';

export interface RewriteCopy {
  title: string;
  intro: string;
  formLabel: string;
  forms: Record<RewriteForm, string>;
  voiceLabel: string;
  voices: Record<VoiceKind, string>;
  lengthLabel: string;
  lengths: Record<RewriteLength, string>;
  axesLabel: string;
  customPremiseLabel: string;
  customPremisePlaceholder: string;
  customPremiseHint: string;
  outletLabel: string;
  otherOutlet: string;
  customOutletLabel: string;
  customOutletPlaceholder: string;
  customOutletHint: string;
  personLabel: string;
  personPlaceholder: string;
  personHint: string;
  write: string;
  writing: string;
  requestFailed: string;
  stopWaiting: string;
  stoppingHint: string;
  optionsChanged: string;
  original: string;
  result: string;
  copy: string;
  copied: string;
  listen: string;
  listenDebate: string;
  listenPause: string;
  listenResume: string;
  listenStop: string;
  listenNext: string;
  listenSpeaking: (speaker: string, index: number, total: number) => string;
  listenUnsupported: string;
  /** Link under a simulation: it is kept on that person's or outlet's profile. */
  onProfile: string;
  /** Why a simulated person's text says what it says. */
  notes: {
    title: string;
    hint: string;
    basis: Record<'assumed' | 'known' | 'article', string>;
    explain: Record<'assumed' | 'known' | 'article', string>;
    close: string;
    change: string;
    changeLabel: string;
    changePlaceholder: string;
    changeSubmit: string;
    corrected: string;
    /** When the pass that marks where each position comes from could not run. */
    missing: string;
    none: string;
    /** Every marked position is assumed: nothing ties the text to the article or the record. */
    allAssumed: string;
    /** Ways out of a note, for a reader who wants to check it. */
    lookUp: string;
    openArticle: string;
    seeReading: string;
    askAi: string;
    askQuestion: (quote: string) => string;
    askSend: string;
    asking: string;
    askNote: string;
    askFrom: string;
  };
  /** Who made a simulation: it is written in someone's voice by somebody. */
  by: {
    /** After an own AI voice was refused for want of stated positions: the link to state them. */
    statePositions: string;
    /** Asked for by an account with no display name. */
    unnamed: (voice: string) => string;
    /** An own profile's AI voice, asked for by its holder. */
    ownVoice: (name: string) => string;
    /** "AI Peter Thiel": how a simulated voice is named everywhere. */
    wrote: (author: string, voice: string) => string;
    brought: (author: string, voice: string) => string;
    anonymous: string;
    yours: (author: string) => string;
    signIn: string;
    signInLink: string;
    /** "Write {name}’s answer ({tag})": the tag is `simulatedTag(language)`. */
    ask: (name: string, tag: string) => string;
    /** On a simulation: the next voice answers this text, not only the article. */
    answerThis: (name: string, tag: string) => string;
    asking: string;
    /** While queued work waits: how many are ahead, then that it is being written. */
    queued: (ahead: number) => string;
    running: string;
    /** Held back briefly so a stronger free model, not the weakest, writes a person's voice. */
    waitingForModel: string;
  };
  /** What goes with a shared simulation's link: it must carry the label by itself. */
  shareText: (title: string, name: string, article: string) => string;
  /** Writing a simulation in the reader's own AI app, or by hand. */
  ownApp: {
    summary: string;
    intro: string;
    step1: string;
    copyPrompt: string;
    copied: string;
    openIn: (app: string) => string;
    step2: string;
    pasteLabel: string;
    pastePlaceholder: string;
    step3: string;
    publish: string;
    checking: string;
    refused: string;
    supplied: string;
  };
  /** Which model writes a simulated voice. */
  model: {
    free: string;
    own: (label: string) => string;
    add: string;
    change: string;
    wrote: (model: string) => string;
    weak: string;
    /** On the public page: the model, as a link to its profile, and what it is. */
    writtenBy: string;
    about: string;
    stronger: string;
  };
  /** Who else could answer the article. */
  others: {
    title: string;
    hint: string;
    mentioned: string;
    outside: string;
    historic: string;
    ask: (name: string) => string;
  };
  send: string;
  again: string;
  facts: (kept: number, total: number) => string;
  changed: string;
  dropped: string;
  added: string;
  noAdded: string;
  pickPerson: string;
  omitted: string;
  evidence: (count: number) => string;
  investigationLabel: string;
  investigationHint: string;
  personErrors: Record<
    'not_found' | 'not_public_voice' | 'ambiguous' | 'lookup_failed' | 'opted_out' | 'no_positions',
    string
  >;
  /** One-tap ways to write a text again. */
  restyle: {
    title: string;
    options: Record<'sharper' | 'calmer' | 'shorter' | 'longer' | 'another', string>;
    hint: string;
    from: string;
  };
  /** The page a simulation lives on, in the simulation's language. */
  page: {
    simulation: string;
    /** Before the page title in the browser tab and link previews. */
    titlePrefix: string;
    notFound: string;
    responseTo: string;
    retellingOf: string;
    reading: string;
    original: string;
    really: (name: string) => string;
    /** The argument between voices: what a text answers, its answers, the whole thread. */
    /** `voice` is `voiceLabel(name, language)`. */
    inReplyTo: (voice: string, title: string) => string;
    answers: string;
    wholeArgument: string;
    argumentKicker: string;
    argumentTitle: (article: string) => string;
    argumentIntro: string;
    answersArticle: string;
    answersText: (voice: string) => string;
    writtenBy: (model: string) => string;
    readText: string;
    /** Over a draft of an own profile's AI voice, which only its holder sees. */
    draft: string;
    /** Before the positions an own profile's AI voice was written from. */
    draftFrom: string;
  };
  labels: {
    neutral: string;
    perspective: (premises: string) => string;
    outlet: (name: string) => string;
    person: (name: string) => string;
    /** An own profile's AI voice: written from what its holder stated, not from a public record. */
    personAiVoice: (name: string) => string;
    /** A simulation of someone who has died: a thought experiment, and it says so. */
    personHistoric: (name: string, died: string) => string;
    /** A simulation written outside BiasLens and pasted in. */
    personSupplied: (name: string) => string;
    /** Approved by the profile's verified holder; still written by AI. `date` is already formatted. */
    personApproved: (name: string, date: string) => string;
    /** Written again by AI from what the profile's verified holder said to change. */
    personChangedByHolder: (name: string) => string;
    /** Written by the profile's verified holder themselves. */
    personOwn: (name: string) => string;
    biaslens: string;
    letter: string;
    me: string;
  };
}

/** The words, in `messages/*.json` under `rewrite`; see `copy.ts`. */
export const rewriteCopy: (language: OutputLanguage) => RewriteCopy = cached((language) =>
  copyFrom<RewriteCopy>(language, 'rewrite'),
);
