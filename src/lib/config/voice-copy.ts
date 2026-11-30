/**
 * Words of what a profile's verified holder does with their voice: approve a
 * simulation, change what it says, answer themselves, and the page that lists
 * it all. English only so far, as the profile pages they sit on.
 */
import type { OutputLanguage } from './languages';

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

const en: VoiceCopy = {
  yours: (name) => `You hold the profile of ${name}`,
  openHint:
    'Read it as if you had written it. Approve it as it stands, change what it says, or answer the article yourself.',
  approvedHint:
    'You approved this. Its label says so, with the date, and still says AI wrote it. You can take the approval back.',
  approve: 'Approve it as it stands',
  unapprove: 'Take back my approval',
  change: 'Change what it says',
  changeLabel: 'What would you say instead?',
  changePlaceholder: 'Say it or type it, in your own words.',
  changeHint: (name) =>
    `Kept as a position you stated. The text is written again around it, labelled as changed by ${name}, and every later simulation of you is given it. You can also tap a marked passage above to change just that.`,
  changeSubmit: 'Write it again',
  changing: 'Writing it again…',
  changingHint: 'This takes up to a minute.',
  answer: 'Answer it yourself',
  answerLabel: 'Your answer',
  answerPlaceholder: 'Say it or type it. Paragraphs are kept.',
  answerHint: (name) =>
    `Published on your profile as written by ${name}, apart from everything AI wrote. Nothing is changed by AI.`,
  answerSubmit: 'Publish my answer',
  answerTitle: (name, title) => `${name} answers: ${title}`.slice(0, 200),
  publishing: 'Publishing…',
  failed: 'That did not go through. Try again.',
  page: {
    title: (name) => `My voice: ${name}`,
    intro: (name) =>
      `Everything written here in the voice of ${name}, newest first. Open one to approve it, change what it says, or answer the article yourself.`,
    texts: 'In your voice',
    none: (name) =>
      `Nothing is written in the voice of ${name} yet. When someone asks how you would answer an article, it appears here.`,
    states: {
      yours: 'Written by you',
      approved: 'Approved by you',
      changed: 'Changed by you, not approved yet',
      open: 'Not reviewed',
    },
    answering: (title) => `Answering «${title}»`,
    review: 'Open',
    positions: 'What you stated',
    positionsIntro: (name) =>
      `Every later simulation of ${name} is given these, in your words. What a reader changes is never given.`,
    noPositions: 'Nothing yet. When you change what a simulation says, it is kept here.',
    withdraw: 'Take it back',
    withdrawn: 'Taken back',
    fromText: 'said about',
  },
  ownKicker: (name) => `${name} · in their own words`,
  ownBy: (name) => `Written by ${name}, who holds this profile with proof.`,
};

export function voiceCopy(language: OutputLanguage): VoiceCopy {
  void language;
  return en;
}
