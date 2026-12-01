/**
 * Words for replies: the composer, the page the receiver opens, and the text
 * that travels in a message. In the report's language, like the report.
 */
import type { OutputLanguage } from './languages';

import type { Occasion, ReplyBlock, ReplyLength } from './reply-occasions';
import { cached, copyFrom } from './copy';

export interface ReplyCopy {
  composerTitle: string;
  composerIntro: string;
  occasionLabel: string;
  occasions: Record<Occasion, { label: string; hint: string }>;
  lengthLabel: string;
  lengths: Record<ReplyLength, string>;
  blocksLabel: string;
  blocks: Record<ReplyBlock, string>;
  nameLabel: string;
  namePlaceholder: string;
  noteLabel: string;
  notePlaceholder: string;
  preview: string;
  create: string;
  creating: string;
  share: string;
  copyText: string;
  copyLink: string;
  copied: string;
  downloadImage: string;
  openPage: string;
  sendVia: string;
  /** The mail channel in the share list. */
  email: string;
  failed: string;
  open: string;
  // Finding sentences
  attribution: (claim: string, voice: string) => string;
  figureNoSample: (value: string, about: string) => string;
  figureNoSource: (value: string, about: string) => string;
  oneSided: (supports: number, known: number) => string;
  notHeard: (who: string, why: string) => string;
  // Message text
  readingOf: (title: string, publication: string | null) => string;
  questionForAuthor: string;
  // Receiver page
  sentBy: (name: string | null) => string;
  sentNote: string;
  cardSent: (name: string | null) => string;
  threeThings: string;
  guessTitle: string;
  guessQuestion: (claim: string) => string;
  guessRight: string;
  guessWrong: (answer: string) => string;
  guessSkip: string;
  disagree: string;
  fullReading: string;
  replyBack: (name: string | null) => string;
  examineAny: string;
  author: string;
  aiNote: string;
}

/** The words, in `messages/*.json` under `reply`; see `copy.ts`. */
export const replyCopy: (language: OutputLanguage) => ReplyCopy = cached((language) =>
  copyFrom<ReplyCopy>(language, 'reply'),
);
