import type en from '../../../messages/en.json';
import { copyFrom } from './copy';
import type { OutputLanguage } from './languages';

type Texts<T> = { [K in keyof T]: T[K] extends string ? string : Texts<T[K]> };
type Raw = Texts<(typeof en)['desk']>;
type Count = (count: number) => string;

/** The desk's words; the sentences that take a value are functions (messages/_args.json). */
export type DeskCopy = Omit<
  Raw,
  'hello' | 'writing' | 'following' | 'feed' | 'investigations' | 'profile'
> & {
  hello: (name: string) => string;
  writing: Omit<Raw['writing'], 'updated'> & { updated: (time: string) => string };
  following: Omit<Raw['following'], 'quiet'> & { quiet: (days: number, count: number) => string };
  feed: {
    reading: (title: string) => string;
    own: (name: string, title: string) => string;
    simulated: (voice: string, title: string) => string;
    simulatedReply: (voice: string, title: string) => string;
  };
  investigations: Omit<Raw['investigations'], 'versions' | 'review' | 'flags'> & {
    versions: Count;
    review: Count;
    flags: Count;
  };
  profile: Omit<Raw['profile'], 'feeds'> & {
    feeds: Count;
  };
};

export function deskCopy(language: OutputLanguage): DeskCopy {
  return copyFrom<DeskCopy>(language, 'desk');
}
