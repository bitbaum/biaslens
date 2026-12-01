/**
 * Words of what a profile's verified holder does with their voice: approve a
 * simulation, change what it says, answer themselves, and the page that lists
 * it all. In the simulation's language on its page; Swiss German is the
 * German respelled.
 */

import type { OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

export interface VoiceCopy {
  yours: (name: string) => string;
  openHint: string;
  approvedHint: string;
  approve: string;
  unapprove: string;
  change: string;
  changeLabel: string;
  changePlaceholder: string;
  changeHint: (name: string) => string;
  changeSubmit: string;
  changing: string;
  changingHint: string;
  answer: string;
  answerLabel: string;
  answerPlaceholder: string;
  answerHint: (name: string) => string;
  answerSubmit: string;
  answerTitle: (name: string, title: string) => string;
  publishing: string;
  failed: string;
  page: {
    title: (name: string) => string;
    intro: (name: string) => string;
    texts: string;
    none: (name: string) => string;
    states: Record<'yours' | 'approved' | 'changed' | 'open', string>;
    answering: (title: string) => string;
    review: string;
    positions: string;
    positionsIntro: (name: string) => string;
    noPositions: string;
    withdraw: string;
    withdrawn: string;
    fromText: string;
  };
  ownKicker: (name: string) => string;
  ownBy: (name: string) => string;
}

/** The words, in `messages/*.json` under `voice`; see `copy.ts`. */
export const voiceCopy: (language: OutputLanguage) => VoiceCopy = cached((language) =>
  copyFrom<VoiceCopy>(language, 'voice'),
);
