import type en from '../../../messages/en.json';
import type { AccountLabels } from '@/lib/first-person/account';
import { LANGUAGES, type OutputLanguage } from './languages';
import { cached, copyFrom } from './copy';

type Raw = { [K in keyof (typeof en)['firstPerson']]: string };

/** The guided first-person account's words; sentences that take a value are functions (messages/_args.json). */
export type FirstPersonCopy = Omit<
  Raw,
  'boxes' | 'checkFound' | 'replaced' | 'inBlock' | 'savedDraft'
> & {
  boxes: (count: number) => string;
  checkFound: (count: number) => string;
  replaced: (name: string) => string;
  inBlock: (block: string) => string;
  savedDraft: (time: string) => string;
};

export const firstPersonCopy = cached((language: OutputLanguage): FirstPersonCopy =>
  copyFrom<FirstPersonCopy>(language, 'firstPerson'),
);

/** The headings and item labels the account's Markdown is written with, in one language. */
export function accountLabels(language: OutputLanguage): AccountLabels {
  const c = firstPersonCopy(language);
  return {
    happened: c.happened,
    known: c.known,
    documents: c.documents,
    asking: c.asking,
    kinds: { claim: c.kindClaim, document: c.kindDocument, hearsay: c.kindHearsay },
  };
}

/** Every language's labels, so a draft written in one opens in the guided form in any. */
export const allAccountLabels = (): AccountLabels[] => LANGUAGES.locales.map(accountLabels);
