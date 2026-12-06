/**
 * Every word a report screen (and a reply) shows, in the report's language.
 * The owner saw German analysis under English headings; the language of the
 * analysis now decides the language of the page around it. `de-CH` is the
 * German copy with Swiss spelling applied.
 */
import type { ClaimSupport, ClaimType, Genre, Stance } from '@/lib/analysis/report';
import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export interface ReportCopy {
  aiNote: string;
  genre: Record<Genre, string>;
  origin: { page: string; pdf: string; pastedWithUrl: string; pasted: string };
  openSource: string;
  truncated: string;
  bylineFromPage: string;
  jump: string;
  /** The first screen of a reading: what matters most, and who could answer. */
  first: {
    findings: string;
    show: string;
    answer: string;
    answerHint: string;
    fullReading: string;
    /** Under the first screen: what the folded full reading holds, and the button that opens it. */
    moreHint: string;
    showFull: string;
  };
  sections: {
    glance: string;
    keyAssumption: string;
    assumption: string;
    test: string;
    article: string;
    techniques: string;
    voices: string;
    figures: string;
    claims: string;
    strongestCase: string;
    strongestObjection: string;
    missingVoices: string;
    questions: string;
    whatWouldChange: string;
    ask: string;
    provenance: string;
  };
  nav: { article: string; voices: string; figures: string; claims: string; arguments: string };
  filters: { detection: string; voice: string; claim: string; figure: string };
  articleHint: string;
  claimType: Record<ClaimType, string>;
  support: Record<ClaimSupport, string>;
  stance: Record<Stance, string>;
  stanceToClaim: string;
  author: string;
  quoted: string;
  anonymous: string;
  noPassage: string;
  showInText: string;
  close: string;
  why: string;
  neutralWording: string;
  definition: string;
  figureFlags: { noSource: string; noSample: string; noComparison: string; source: string };
  empty: { detections: string; voices: string; figures: string };
  quotedWords: (words: number) => string;
  glance: {
    genre: (genre: string) => string;
    noVoices: string;
    voices: (total: number, supports: number, opposes: number, other: number) => string;
    oneSided: string;
    anonymous: (count: number) => string;
    figures: (total: number, unsourced: number) => string;
    polls: (count: number) => string;
    missingResponse: string;
    sameSource: (a: string, b: string) => string;
    detections: (count: number) => string;
    noDetections: string;
  };
  provenance: {
    grounded: (found: number, proposed: number) => string;
    dropped: (count: number) => string;
    digest: string;
    /** The two model passes, named in the method line. */
    passes: Record<'reading' | 'assessment', string>;
    notStored: string;
    download: string;
    challenge: string;
  };
  /** The sections under the findings, each folded until it is opened. */
  tabs: {
    label: string;
    reading: string;
    answers: string;
    rewrite: string;
    ask: string;
    rewriteHint: string;
    askHint: string;
  };
  saved: {
    fresh: string;
    before: string;
    own: string;
    copy: string;
    copied: string;
    prompt: string;
  };
  askBox: {
    title: string;
    intro: string;
    live: string;
    passageFrom: (title: string) => string;
    startersTitle: string;
    starters: { main: string; assumption: string; challenge: string };
    placeholder: string;
    send: string;
    stop: string;
    note: (language: string) => string;
    failed: string;
    stopped: string;
    unreachable: string;
  };
  run: (method: string, prompt: string) => string;
  developer: string;
  delete: {
    button: string;
    confirm: string;
    deleting: string;
    failed: string;
    yes: string;
    keep: string;
  };
}

/** The words, in `messages/*.json` under `report`; see `copy.ts`. */
export const reportCopy: (language: OutputLanguage) => ReportCopy = cached((language) =>
  copyFrom<ReportCopy>(language, 'report', (t) => ({
    glance: {
      // Only the parts that apply, joined: "3 voices heard: 2 support the central claim, 1 opposes it."
      voices: (total: number, supports: number, opposes: number, other: number) =>
        t('glance.voicesTotal', { total }) +
        [
          supports && t('glance.voicesSupport', { count: supports }),
          opposes && t('glance.voicesOppose', { count: opposes }),
          other && t('glance.voicesOther', { count: other }),
        ]
          .filter(Boolean)
          .join(', ') +
        '.',
    },
  })),
);
