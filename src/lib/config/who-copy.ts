import type en from '../../../messages/en.json';
import { cached, copyFrom } from './copy';
import type { OutputLanguage } from './languages';

/** Every text of the namespace as a string, before the sentences that take values are typed below. */
type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
type Raw = Texts<(typeof en)['who']>;
type Count = (count: number) => string;

/** The words of the Voices pages (/who) and of finding a voice, in the reader's language. */
export type WhoCopy = Omit<Raw, 'index' | 'find'> & {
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
};

/** The words, in `messages/*.json` under `who`; see `copy.ts`. */
export const whoCopy: (language: OutputLanguage) => WhoCopy = cached((language) =>
  copyFrom<WhoCopy>(language, 'who'),
);
