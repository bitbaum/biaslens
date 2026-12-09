import type en from '../../../messages/en.json';
import { cached, copyFrom } from './copy';
import type { OutputLanguage } from './languages';

/** Every text of the namespace as a string, before the sentences that take values are typed below. */
type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
type Raw = Texts<(typeof en)['who']>;
type Count = (count: number) => string;

/** The words of the Voices pages (/who) and of finding a voice, in the reader's language. */
export type WhoCopy = Omit<Raw, 'index' | 'find' | 'detail' | 'debate'> & {
  index: Omit<Raw['index'], 'dek' | 'readings' | 'simulations'> & {
    dek: (tag: string) => string;
    readings: Count;
    simulations: Count;
  };
  find: Omit<Raw['find'], 'matches' | 'died' | 'notOffered' | 'link' | 'start' | 'badLink'> & {
    matches: Count;
    died: (date: string) => string;
    notOffered: Count;
    link: (number: number) => string;
    start: (name: string) => string;
    badLink: (number: number) => string;
  };
  detail: Omit<
    Raw['detail'],
    | 'metaDescription'
    | 'portraitAlt'
    | 'flagAlt'
    | 'logoAlt'
    | 'startedNotice'
    | 'sharePerson'
    | 'shareOutlet'
    | 'shareRecord'
    | 'selfClaim'
    | 'startedContact'
    | 'selfLinksIntro'
    | 'readerSourcesIntro'
    | 'readAt'
    | 'answersTitle'
    | 'answersIntro'
    | 'answeringPrefix'
    | 'notReached'
    | 'publishedBy'
    | 'workSource'
    | 'recordingsIntro'
    | 'trackIntro'
    | 'trackClaims'
    | 'trackFigures'
    | 'trackOneSided'
    | 'trackMissingResponse'
    | 'simulationsIntro'
    | 'approvedTag'
    | 'noSimulationsPerson'
    | 'noSimulationsOutlet'
    | 'sourcesReadAt'
  > & {
    metaDescription: (label: string, description: string | null) => string;
    portraitAlt: (label: string) => string;
    flagAlt: (label: string) => string;
    logoAlt: (label: string) => string;
    startedNotice: (label: string) => string;
    sharePerson: (label: string) => string;
    shareOutlet: (label: string) => string;
    shareRecord: (label: string) => string;
    selfClaim: (label: string, date: string) => string;
    startedContact: (contact: string) => string;
    selfLinksIntro: (label: string) => string;
    readerSourcesIntro: (label: string) => string;
    readAt: (date: string) => string;
    answersTitle: (label: string) => string;
    answersIntro: (label: string) => string;
    answeringPrefix: (title: string) => string;
    notReached: (list: string) => string;
    publishedBy: (by: string) => string;
    workSource: (name: string) => string;
    recordingsIntro: (label: string) => string;
    trackIntro: Count;
    trackClaims: (
      total: number,
      data: number,
      citation: number,
      quoted: number,
      none: number,
    ) => string;
    trackFigures: (total: number, unsourced: number, polls: number) => string;
    trackOneSided: Count;
    trackMissingResponse: Count;
    simulationsIntro: (label: string) => string;
    approvedTag: (label: string) => string;
    noSimulationsPerson: (label: string) => string;
    noSimulationsOutlet: (label: string) => string;
    sourcesReadAt: (date: string) => string;
  };
  debate: Omit<Raw['debate'], 'stepFirst' | 'stepSecond' | 'recentTurns' | 'adding'> & {
    stepFirst: (name: string) => string;
    stepSecond: (name: string) => string;
    recentTurns: Count;
    adding: (name: string) => string;
  };
};

/** The words, in `messages/*.json` under `who`; see `copy.ts`. */
export const whoCopy: (language: OutputLanguage) => WhoCopy = cached((language) =>
  copyFrom<WhoCopy>(language, 'who'),
);
